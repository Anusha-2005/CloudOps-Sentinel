import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import app from "../src/app.js";
import Server from "../src/models/Server.js";

function simulateStorage(t) {
  const rows = new Map();
  const collection = Server.collection;
  function save(doc) {
    for (const row of rows.values()) {
      if (row.hostname === doc.hostname && !row._id.equals(doc._id)) {
        throw Object.assign(new Error("private database detail"), {
          code: 11000, keyPattern: { hostname: 1 },
        });
      }
    }
    rows.set(String(doc._id), doc);
  }
  t.mock.method(collection, "insertOne", async doc => {
    save(doc);
    return { acknowledged: true, insertedId: doc._id };
  });
  t.mock.method(collection, "find", () => ({ toArray: async () => [...rows.values()] }));
  t.mock.method(collection, "findOne", async filter => rows.get(String(filter._id)) ?? null);
  t.mock.method(collection, "findOneAndUpdate", async (filter, update, options) => {
    const row = rows.get(String(filter._id));
    if (!row) return null;
    const updated = { ...row, ...update.$set };
    save(updated);
    return options.returnDocument === "after" ? updated : row;
  });
  t.mock.method(collection, "findOneAndDelete", async filter => {
    const key = String(filter._id);
    const row = rows.get(key);
    rows.delete(key);
    return row ?? null;
  });
}

async function startApi(t) {
  simulateStorage(t);
  const listener = app.listen(0, "127.0.0.1");
  await once(listener, "listening");
  t.after(() => new Promise(resolve => listener.close(resolve)));
  const origin = "http://127.0.0.1:" + listener.address().port;
  return async function request(method, path, status, body) {
    const response = await fetch(origin + path, {
      method, headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, status, method + " " + path + " " + JSON.stringify(result));
    assert.equal(result.success, status < 400);
    assert.ok(result.message);
    return result;
  };
}

const base = "/api/servers";
const valid = { serverName: "Web", hostname: "WEB-01", ipAddress: "192.0.2.1" };

test("CRUD lifecycle and preservation of omitted PATCH fields", async t => {
  const request = await startApi(t);
  assert.deepEqual((await request("GET", base, 200)).data, []);
  const created = (await request("POST", base, 201, valid)).data;
  const item = base + "/" + created._id;
  assert.equal(created.hostname, "web-01");
  assert.equal(created.cpuThreshold, 80);
  assert.deepEqual((await request("GET", base, 200)).data, [created]);
  assert.deepEqual((await request("GET", item, 200)).data, created);
  const updated = (await request("PATCH", item, 200, { status: "Warning" })).data;
  assert.deepEqual(updated, { ...created, status: "Warning", updatedAt: updated.updatedAt });
  assert.deepEqual((await request("GET", item, 200)).data, updated);
  assert.deepEqual((await request("DELETE", item, 200)).data, updated);
  await request("GET", item, 404);
  await request("GET", "/api/health", 200);
});

test("invalid IDs return 400 and missing records return 404", async t => {
  const request = await startApi(t);
  for (const method of ["GET", "PATCH", "DELETE"]) {
    const body = method === "PATCH" ? { status: "Warning" } : undefined;
    await request(method, base + "/invalid", 400, body);
    await request(method, base + "/000000000000000000000001", 404, body);
  }
});

test("invalid request bodies and schema violations return 400", async t => {
  const request = await startApi(t);
  for (const body of [[], "{", { hostname: "web-02" }, { ...valid, ipAddress: "invalid" }]) {
    await request("POST", base, 400, body);
  }
  const created = (await request("POST", base, 201, valid)).data;
  const item = base + "/" + created._id;
  for (const body of [{}, { _id: created._id }, { $set: { status: "Critical" } },
    { status: "offline" }, { cpuThreshold: 101 }, { memoryThreshold: "private-invalid-value" }]) {
    const failure = await request("PATCH", item, 400, body);
    assert.doesNotMatch(JSON.stringify(failure), /private-invalid-value/);
  }
  assert.deepEqual((await request("GET", item, 200)).data, created);
});

test("duplicate hostnames return 409 on create and update", async t => {
  const request = await startApi(t);
  const created = (await request("POST", base, 201, valid)).data;
  const duplicate = await request("POST", base, 409, { ...valid, hostname: "web-01" });
  assert.doesNotMatch(JSON.stringify(duplicate), /private database detail/);
  await request("POST", base, 201, { ...valid, hostname: "web-02" });
  const item = base + "/" + created._id;
  await request("PATCH", item, 409, { hostname: "WEB-02" });
  assert.deepEqual((await request("GET", item, 200)).data, created);
});

test("unexpected storage errors return sanitized JSON", async t => {
  const request = await startApi(t);
  Server.collection.find.mock.mockImplementationOnce(() => { throw new Error("private storage failure"); });
  const failure = await request("GET", base, 500);
  assert.doesNotMatch(JSON.stringify(failure), /private storage failure|stack/);
});
