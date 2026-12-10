import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Incident from "../src/models/Incident.js";
import { createSampleIncidents } from "../src/services/incidentService.js";

const id = () => new mongoose.Types.ObjectId();
const cpu = { resource: "cpu", value: 95, threshold: 80, severity: "Critical" };
const sample = () => ({ _id: id(), server: id(), anomalies: [cpu] });

test("incident schema requires valid references, bounded evidence and a unique sample/resource key", async () => {
  const bad = new Incident({ resource: "network", measuredValue: 101, threshold: -1, severity: "unknown", status: "bad" });
  await assert.rejects(bad.validate(), err => ["server", "metricsSample", "title", "description", "resource",
    "measuredValue", "threshold", "severity", "status"].every(field => err.errors[field]));
  assert.ok(Incident.schema.indexes().some(([key, options]) =>
    JSON.stringify(key) === JSON.stringify({ metricsSample: 1, resource: 1 }) && options.unique));
});

test("critical resources create once per sample, replay preserves lifecycle, and duplicate races are verified", async t => {
  const rows = new Map();
  t.mock.method(Incident.collection, "createIndex", async () => "metricsSample_1_resource_1");
  const collection = Incident.collection;
  const write = t.mock.method(collection, "updateOne", async (filter, update, options) => {
    assert.ok(options.upsert);
    assert.deepEqual(Object.keys(update), ["$setOnInsert"]);
    const key = filter.metricsSample + "/" + filter.resource;
    if (!rows.has(key)) rows.set(key, update.$setOnInsert);
    return { acknowledged: true };
  });
  const first = sample();
  const warning = { ...cpu, severity: "Warning" };
  for (const anomalies of [[], [warning]]) await createSampleIncidents({ ...first, anomalies });
  assert.equal(rows.size, 0);
  first.anomalies.push({ ...cpu, resource: "disk" }, warning);
  await createSampleIncidents(first);
  assert.equal(rows.size, 2);
  const row = rows.get(first._id + "/cpu");
  assert.equal(row.status, "Open");
  assert.ok(row.server.equals(first.server));
  assert.equal(row.measuredValue, 95);
  row.status = "Resolved";
  row.resolvedAt = new Date();
  await createSampleIncidents(first);
  assert.strictEqual(rows.get(first._id + "/cpu"), row);
  await createSampleIncidents(sample());
  assert.equal(rows.size, 3);
  const race = Object.assign(new Error("concurrent insert"), {
    code: 11000, keyPattern: { metricsSample: 1, resource: 1 },
  });
  t.mock.method(collection, "findOne", async () => ({ _id: row._id }));
  write.mock.mockImplementationOnce(async () => { throw race; });
  await createSampleIncidents(first);
  collection.findOne.mock.mockImplementationOnce(async () => null);
  write.mock.mockImplementationOnce(async () => { throw race; });
  await assert.rejects(createSampleIncidents(first), race);
  write.mock.mockImplementationOnce(async () => { throw new Error("storage offline"); });
  await assert.rejects(createSampleIncidents(first), /storage offline/);
});
