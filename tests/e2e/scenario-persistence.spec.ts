import { expect, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import type { Scenario } from "../../src/lib/training/types";
import { baseline } from "../fixtures/training";
import { test } from "./mongo-fixtures";

async function beginSession(request: APIRequestContext) {
  const response = await request.get("/api/scenarios");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ items: [] });
}

async function save(request: APIRequestContext, requestId = randomUUID()) {
  const response = await request.post("/api/scenarios", {
    data: { inputs: baseline, requestId },
  });
  expect(response.status()).toBe(201);
  const { scenario } = (await response.json()) as { scenario: Scenario };
  return scenario;
}

test("creates the unique retry, recent history, and expiry indexes in MongoDB", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  await save(request);

  expect(await scenarios.listIndexes().toArray()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        key: { sessionHash: 1, requestId: 1 },
        unique: true,
      }),
      expect.objectContaining({
        key: { sessionHash: 1, savedAt: -1, _id: -1 },
      }),
      expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
    ]),
  );
});

test("expires an individual record and orders equal save timestamps by descending ID", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const [first, second, expired] = [
    await save(request),
    await save(request),
    await save(request),
  ];
  const savedAt = new Date("2026-01-01T00:00:00.000Z");
  const update = await scenarios.updateMany(
    { _id: { $in: [new ObjectId(first.id), new ObjectId(second.id)] } },
    { $set: { savedAt } },
  );
  expect(update.matchedCount).toBe(2);
  const expiry = await scenarios.updateOne(
    { _id: new ObjectId(expired.id) },
    { $set: { expiresAt: new Date(0) } },
  );
  expect(expiry.matchedCount).toBe(1);

  const response = await request.get("/api/scenarios");
  expect(response.status()).toBe(200);
  expect(
    (await response.json()).items.map((item: Scenario) => item.id),
  ).toEqual([first.id, second.id].sort().reverse());
  expect((await request.get(`/api/scenarios/${expired.id}`)).status()).toBe(
    404,
  );
  expect((await request.delete(`/api/scenarios/${expired.id}`)).status()).toBe(
    404,
  );
});

test("the same request ID is independent across anonymous sessions", async ({
  request,
  scenarios,
  playwright,
  baseURL,
}) => {
  const other = await playwright.request.newContext({ baseURL });
  try {
    await beginSession(request);
    await beginSession(other);
    const requestId = randomUUID();
    const [first, second] = await Promise.all([
      save(request, requestId),
      save(other, requestId),
    ]);
    const records = await scenarios.find({ requestId }).toArray();
    expect(records).toHaveLength(2);
    expect(new Set(records.map(({ sessionHash }) => sessionHash)).size).toBe(2);
    expect(first.id).not.toBe(second.id);
    expect((await request.get(`/api/scenarios/${second.id}`)).status()).toBe(
      404,
    );
    expect((await other.get(`/api/scenarios/${first.id}`)).status()).toBe(404);
  } finally {
    await other.dispose();
  }
});

test("UUID letter case does not duplicate a saved or deleted attempt", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const saved = await save(request, requestId);
  const uppercase = requestId.toUpperCase();

  const repeat = await request.post("/api/scenarios", {
    data: { inputs: baseline, requestId: uppercase },
  });
  expect(repeat.status()).toBe(200);
  expect(await repeat.json()).toEqual({ scenario: saved });

  // Simulate a record created before UUID case was normalized.
  const legacy = await scenarios.updateOne(
    { _id: new ObjectId(saved.id) },
    { $set: { requestId: uppercase } },
  );
  expect(legacy.matchedCount).toBe(1);
  const legacyReplay = await request.post("/api/scenarios", {
    data: { inputs: baseline, requestId },
  });
  expect(legacyReplay.status()).toBe(200);
  expect(await legacyReplay.json()).toEqual({ scenario: saved });

  expect((await request.delete(`/api/scenarios/${saved.id}`)).status()).toBe(
    204,
  );
  const deleted = await request.post("/api/scenarios", {
    data: { inputs: baseline, requestId },
  });
  expect(deleted.status()).toBe(409);
  expect(await deleted.json()).toMatchObject({
    error: { code: "SCENARIO_DELETED" },
  });
  expect((await (await request.get("/api/scenarios")).json()).items).toEqual(
    [],
  );
});
