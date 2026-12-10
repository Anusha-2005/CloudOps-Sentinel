import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Metrics from "../src/models/Metrics.js";
import Server from "../src/models/Server.js";
import { simulateMetrics } from "../src/services/metricsSimulator.js";
import { collectMetrics, startMetricsCollector } from "../src/services/metricsCollector.js";
import { evaluateThresholds } from "../src/services/monitoringService.js";

const server = { _id: new mongoose.Types.ObjectId(), cpuThreshold: 80, memoryThreshold: 85, diskThreshold: 99 };
const reading = { cpuUsage: 80, memoryUsage: 85, diskUsage: 99, networkInboundBytesPerSecond: 12000, networkOutboundBytesPerSecond: 800 };

test("evaluate each resource against its own threshold, including the 100% boundary", () => {
  assert.deepEqual(evaluateThresholds(reading, server), []);
  assert.deepEqual(evaluateThresholds({ cpuUsage: 80.1, memoryUsage: 95, diskUsage: 100 }, server), [
    { resource: "cpu", value: 80.1, threshold: 80, severity: "Warning" },
    { resource: "memory", value: 95, threshold: 85, severity: "Critical" },
    { resource: "disk", value: 100, threshold: 99, severity: "Critical" },
  ]);
  assert.deepEqual(evaluateThresholds({ ...reading, diskUsage: 100 }, { ...server, diskThreshold: 100 }), []);
});

test("schema validates sample units, server reference and timestamp", async () => {
  const valid = { ...reading, server: server._id };
  await new Metrics(valid).validate();
  for (const [field, value] of Object.entries({ cpuUsage: -1, memoryUsage: Infinity, diskUsage: 101,
    networkInboundBytesPerSecond: -1, networkOutboundBytesPerSecond: Infinity, recordedAt: "invalid", server: null })) {
    await assert.rejects(new Metrics({ ...valid, [field]: value }).validate(), err => Boolean(err.errors[field]));
  }
});

test("simulated readings follow previous values and stay within bounds", async () => {
  const now = () => new Date("2026-01-01T00:00:00Z");
  let previous = reading;
  for (const number of [0, 0.2, 0.7, 0.99]) {
    const options = { now, random: () => number };
    const next = simulateMetrics(previous, options);
    assert.deepEqual(next, simulateMetrics(previous, options));
    assert.equal(next.recordedAt.getTime(), now().getTime());
    assert.ok(Math.abs(next.diskUsage - previous.diskUsage) < 0.2);
    assert.notEqual(next.cpuUsage, previous.cpuUsage);
    await new Metrics({ ...next, server: server._id }).validate();
    previous = next;
  }
});

test("collector selects active servers and isolates invalid samples", async t => {
  const second = { ...server, _id: new mongoose.Types.ObjectId(), cpuThreshold: 30 };
  t.mock.method(Server.collection, "find", filter => {
    assert.deepEqual(filter, { isActive: true });
    return { toArray: async () => [server, second] };
  });
  t.mock.method(Metrics.collection, "findOne", async filter =>
    filter.server.equals(second._id) ? { ...reading, server: second._id } : null);
  const saved = [];
  const failures = [];
  t.mock.method(Metrics.collection, "find", () => ({ toArray: async () => [] }));
  t.mock.method(Metrics.collection, "updateOne", async () => ({ acknowledged: true }));
  t.mock.method(Metrics.collection, "insertOne", async doc => {
    saved.push(doc);
    return { acknowledged: true, insertedId: doc._id };
  });
  await collectMetrics({
    createIncidents: async sample => assert.equal(String(saved[0]._id), String(sample._id)),
    simulate: previous => ({ ...reading, diskUsage: previous ? 40 : -1 }),
    report: message => failures.push(message),
  });
  assert.equal(failures.length, 1);
  assert.equal(saved.length, 1);
  assert.ok(saved[0].server.equals(second._id));
  assert.equal(saved[0].anomalies[0].severity, "Critical");
});

test("partial incident delivery survives restart and retries even with no active server", async t => {
  const pending = [];
  const delivered = new Set();
  let active = [server];
  t.mock.method(Server.collection, "find", () => ({ toArray: async () => active }));
  t.mock.method(Metrics.collection, "findOne", async () => null);
  t.mock.method(Metrics.collection, "find", (filter, options) => {
    assert.deepEqual(filter, { incidentsPending: true });
    assert.equal(options.limit, 50);
    return { toArray: async () => [...pending] };
  });
  t.mock.method(Metrics.collection, "insertOne", async doc => {
    assert.equal(doc.incidentsPending, true);
    pending.push(doc);
    return { acknowledged: true, insertedId: doc._id };
  });
  t.mock.method(Metrics.collection, "updateOne", async (filter, update) => {
    assert.ok(pending[0]._id.equals(filter._id));
    assert.equal(filter.incidentsPending, true);
    assert.equal(update.$unset.incidentsPending, 1);
    assert.equal(delivered.size, 2);
    pending.shift();
    return { acknowledged: true };
  });
  const failures = [];
  await collectMetrics({
    simulate: () => ({ ...reading, cpuUsage: 100, memoryUsage: 100 }),
    createIncidents: async sample => {
      assert.ok(pending[0]._id.equals(sample._id));
      delivered.add(sample._id + "/cpu");
      throw new Error("second write failed");
    },
    report: msg => failures.push(msg),
  });
  assert.equal(failures.length, 1);
  assert.equal(pending.length, 1);
  active = [];
  await collectMetrics({ createIncidents: async sample => {
    for (const event of sample.anomalies) delivered.add(sample._id + "/" + event.resource);
  } });
  assert.equal(pending.length, 0);
  assert.equal(delivered.size, 2);
});

test("failed metrics writes never trigger incident creation", async t => {
  t.mock.method(Metrics.collection, "find", () => ({ toArray: async () => [] }));
  t.mock.method(Server.collection, "find", () => ({ toArray: async () => [server] }));
  t.mock.method(Metrics.collection, "findOne", async () => null);
  t.mock.method(Metrics.collection, "insertOne", async () => { throw new Error("offline"); });
  const createIncidents = t.mock.fn();
  const report = t.mock.fn();
  await collectMetrics({ simulate: () => ({ ...reading, cpuUsage: 100 }), createIncidents, report });
  assert.equal(createIncidents.mock.callCount(), 0);
  assert.equal(report.mock.callCount(), 1);
});

test("scheduler waits for completion and drains the last pass on stop", async () => {
  let finish;
  let scheduled;
  let count = 0;
  const stop = startMetricsCollector({
    collect: () => new Promise(resolve => { finish = resolve; }),
    schedule: (fn, delay) => {
      assert.equal(delay, 60000);
      scheduled = fn;
      return ++count;
    },
    cancel: () => {},
  });
  assert.equal(count, 0);
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(count, 1);
  scheduled();
  const drained = stop();
  finish();
  await drained;
  assert.equal(count, 1);
});
