import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import mongoose from "mongoose";
import app from "../src/app.js";
import Metrics from "../src/models/Metrics.js";
import Server from "../src/models/Server.js";

const id = () => new mongoose.Types.ObjectId();

async function fixture(t) {
  const server = id();
  const other = id();
  const rows = [];
  t.mock.method(Server.collection, "findOne", async filter =>
    [server, other].some(key => key.equals(filter._id)) ? { _id: filter._id, isActive: false } : null);

  function matching(filter, options) {
    assert.deepEqual(Object.entries(options.sort), [["recordedAt", -1], ["_id", -1]]);
    return rows.filter(row => {
      if (!row.server.equals(filter.server)) return false;
      if (!filter.$or) return true;
      const [older, tied] = filter.$or;
      return row.recordedAt < older.recordedAt.$lt ||
        (+row.recordedAt === +tied.recordedAt && String(row._id) < String(tied._id.$lt));
    }).sort((a, b) => b.recordedAt - a.recordedAt || String(b._id).localeCompare(String(a._id)));
  }
  t.mock.method(Metrics.collection, "findOne", async (filter, opts) => matching(filter, opts)[0] ?? null);
  t.mock.method(Metrics.collection, "find", (filter, opts) => ({
    toArray: async () => matching(filter, opts).slice(0, opts.limit),
  }));
  const listener = app.listen(0, "127.0.0.1");
  await once(listener, "listening");
  t.after(() => new Promise(resolve => listener.close(resolve)));
  async function get(key, route, status = 200) {
    const res = await fetch("http://127.0.0.1:" + listener.address().port + "/api/servers/" + key + "/metrics/" + route);
    const json = await res.json();
    assert.equal(res.status, status, JSON.stringify(json));
    assert.equal(json.success, status === 200);
    assert.ok(json.message);
    return json;
  }
  async function add(key, date) {
    const sample = new Metrics({ server: key, recordedAt: date, cpuUsage: 20, memoryUsage: 40,
      diskUsage: 55, networkInboundBytesPerSecond: 1000, networkOutboundBytesPerSecond: 500 });
    await sample.validate();
    rows.push(sample.toObject());
    return String(sample._id);
  }
  return { server, other, get, add };
}

test("empty and inactive servers have readable latest and history", async t => {
  const { server, get } = await fixture(t);
  assert.equal((await get(server, "latest")).data, null);
  const history = await get(server, "history");
  assert.deepEqual(history.data, []);
  assert.equal(history.nextCursor, null);
});

test("server-scoped latest and exclusive history pagination across tied timestamps", async t => {
  const { server, other, add, get } = await fixture(t);
  const oldest = await add(server, "2026-01-01");
  const first = await add(server, "2026-01-02");
  const second = await add(server, "2026-01-02");
  await add(other, "2026-02-01");
  assert.equal((await get(server, "latest")).data._id, second);
  const page = await get(server, "history?limit=1");
  assert.deepEqual(page.data.map(row => row._id), [second]);
  const rest = await get(server, "history?limit=2&cursor=" + encodeURIComponent(page.nextCursor));
  assert.deepEqual(rest.data.map(row => row._id), [first, oldest]);
  assert.equal(rest.nextCursor, null);
});

test("missing servers, invalid IDs, invalid limits and cursors", async t => {
  const { server, get } = await fixture(t);
  for (const route of ["latest", "history"]) {
    await get(id(), route, 404);
    await get("bad", route, 400);
  }
  for (const query of ["limit=0", "limit=201", "limit=1.5", "cursor=nope",
    "cursor=invalid%7C" + id(), "cursor=2026-01-01T00:00:00.000Z%7Cbad"]) {
    await get(server, "history?" + query, 400);
  }
});

test("storage failures return sanitized JSON", async t => {
  const { server, get } = await fixture(t);
  Metrics.collection.findOne.mock.mockImplementationOnce(() => { throw new Error("private storage details"); });
  assert.doesNotMatch(JSON.stringify(await get(server, "latest", 500)), /private storage details|stack/);
});
