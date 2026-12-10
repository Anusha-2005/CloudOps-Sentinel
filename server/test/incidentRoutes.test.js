import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import mongoose from "mongoose";
import app from "../src/app.js";
import Incident from "../src/models/Incident.js";

const id = () => new mongoose.Types.ObjectId();
async function fixture(t) {
  const rows = [];
  function insert(overrides = {}) {
    const doc = new Incident({
      server: id(), metricsSample: id(), resource: "cpu", measuredValue: 97, threshold: 80,
      title: "Critical cpu usage", description: "CPU reached 97%", severity: "Critical",
      createdAt: new Date("2026-01-01"), ...overrides,
    }).toObject();
    rows.push(doc);
    return doc;
  }
  const collection = Incident.collection;
  t.mock.method(collection, "findOne", async filter => rows.find(row => row._id.equals(filter._id)) ?? null);
  t.mock.method(collection, "findOneAndUpdate", async (filter, update, options) => {
    assert.equal(options.returnDocument, "after");
    const row = rows.find(item => item._id.equals(filter._id) && filter.status.$in.includes(item.status));
    if (!row) return null;
    Object.assign(row, update.$set);
    return { ...row };
  });
  t.mock.method(collection, "find", (filter, options) => {
    assert.deepEqual(Object.entries(options.sort), [["createdAt", -1], ["_id", -1]]);
    const matches = rows.filter(row => {
      if (filter.severity && row.severity !== filter.severity) return false;
      if (filter.status && row.status !== filter.status) return false;
      if (!filter.$or) return true;
      const [older, tied] = filter.$or;
      return row.createdAt < older.createdAt.$lt ||
        (+row.createdAt === +tied.createdAt && String(row._id) < String(tied._id.$lt));
    });
    matches.sort((a, b) => b.createdAt - a.createdAt || String(b._id).localeCompare(String(a._id)));
    return { toArray: async () => matches.slice(0, options.limit) };
  });
  const listener = app.listen(0, "127.0.0.1");
  await once(listener, "listening");
  t.after(() => new Promise(resolve => listener.close(resolve)));
  async function request(path = "", method = "GET", body) {
    const response = await fetch("http://127.0.0.1:" + listener.address().port + "/api/incidents" + path, {
      method, headers: { "Content-Type": "application/json" }, body,
    });
    const json = await response.json();
    assert.equal(json.success, response.ok);
    assert.ok(json.message);
    return { status: response.status, ...json };
  }
  return { insert, request };
}

test("list applies both filters and pages exclusive of the cursor, including timestamp ties", async t => {
  const { insert, request } = await fixture(t);
  const empty = await request();
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.data, []);
  assert.equal(empty.nextCursor, null);
  const older = insert();
  const newer = insert();
  insert({ severity: "Warning" });
  insert({ status: "Resolved" });
  assert.equal((await request("?severity=Critical")).data.length, 3);
  assert.equal((await request("?status=Open")).data.length, 3);
  const query = "?status=Open&severity=Critical&limit=1";
  const first = await request(query);
  assert.deepEqual(first.data.map(row => row._id), [String(newer._id)]);
  const last = await request(query + "&cursor=" + encodeURIComponent(first.nextCursor));
  assert.deepEqual(last.data.map(row => row._id), [String(older._id)]);
  assert.equal(last.nextCursor, null);
});

test("details, atomic acknowledge and resolve preserve lifecycle timestamps", async t => {
  const { insert, request } = await fixture(t);
  const row = insert();
  const path = "/" + row._id;
  const detail = await request(path);
  assert.equal(detail.status, 200);
  assert.equal(detail.data.metricsSample, String(row.metricsSample));
  assert.equal(detail.data.server, String(row.server));
  const attempts = await Promise.all([request(path + "/acknowledge", "PATCH"), request(path + "/acknowledge", "PATCH")]);
  assert.deepEqual(attempts.map(result => result.status).sort(), [200, 409]);
  const ack = attempts.find(result => result.status === 200).data;
  assert.equal(ack.status, "Acknowledged");
  assert.ok(ack.acknowledgedAt);
  const resolved = await request(path + "/resolve", "PATCH");
  assert.equal(resolved.status, 200);
  assert.equal(resolved.data.status, "Resolved");
  assert.equal(resolved.data.acknowledgedAt, ack.acknowledgedAt);
  assert.ok(resolved.data.resolvedAt);
  for (const action of ["acknowledge", "resolve"]) {
    assert.equal((await request(path + "/" + action, "PATCH")).status, 409);
  }
  const direct = await request("/" + insert()._id + "/resolve", "PATCH");
  assert.equal(direct.status, 200);
  assert.equal(direct.data.acknowledgedAt, null);
});

test("invalid filters, cursors, IDs, action bodies and missing incidents return JSON errors", async t => {
  const { insert, request } = await fixture(t);
  for (const query of ["severity=Low", "status=Closed", "status=Open&status=Resolved", "other=1",
    "limit=0", "limit=201", "limit=1.5", "cursor=no", "cursor=bad%7C" + id()]) {
    assert.equal((await request("?" + query)).status, 400, query);
  }
  for (const action of ["", "/acknowledge", "/resolve"]) {
    const method = action ? "PATCH" : "GET";
    assert.equal((await request("/bad" + action, method)).status, 400);
    assert.equal((await request("/" + id() + action, method)).status, 404);
  }
  const path = "/" + insert()._id + "/resolve";
  for (const body of ['{"status":"Open"}', "{", "[]"]) {
    assert.equal((await request(path, "PATCH", body)).status, 400);
  }
});

test("unexpected database failures return sanitized errors", async t => {
  const { request } = await fixture(t);
  Incident.collection.find.mock.mockImplementationOnce(() => { throw new Error("private storage detail"); });
  const result = await request();
  assert.equal(result.status, 500);
  assert.doesNotMatch(JSON.stringify(result), /private storage detail|stack/);
});
