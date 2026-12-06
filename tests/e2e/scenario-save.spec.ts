import { expect, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  baseline,
  baselineCalculation as expectedCalculation,
} from "../fixtures/training";
import { test } from "./mongo-fixtures";

async function beginSession(request: APIRequestContext) {
  const response = await request.get("/api/scenarios");
  expect(response.status()).toBe(200);
  expect(response.headers()["set-cookie"]).toMatch(/^training_session=[^;]+/);
}

test("AC-19: repeated calculations write no scenario documents", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const countBefore = await scenarios.countDocuments();

  const first = await request.post("/api/calculate", {
    data: { inputs: baseline },
  });
  const edited = await request.post("/api/calculate", {
    data: { inputs: { ...baseline, employeeCount: "15" } },
  });

  expect(first.status()).toBe(200);
  expect(edited.status()).toBe(200);
  expect(await edited.json()).toMatchObject({
    calculation: { totalExpenditure: "2334.38" },
  });
  expect(await scenarios.countDocuments()).toBe(countBefore);
});

test("AC-20: saves the canonical inputs and server-calculated snapshot", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const requestId = randomUUID();
  const response = await request.post("/api/scenarios", {
    data: {
      requestId,
      inputs: { ...baseline, employeeCount: " 0012 ", trainingHours: "2.5" },
    },
  });

  expect(response.status()).toBe(201);
  expect(response.headers()["cache-control"]).toMatch(/private.*no-store/i);
  const records = await scenarios.find({ requestId }).toArray();
  expect(records).toHaveLength(1);
  const [stored] = records;
  expect(stored).toMatchObject({
    requestId,
    sessionHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    savedAt: expect.any(Date),
    expiresAt: expect.any(Date),
    inputs: baseline,
    calculation: expectedCalculation,
  });
  expect(stored.expiresAt.getTime()).toBeGreaterThan(stored.savedAt.getTime());
  expect(await response.json()).toEqual({
    scenario: {
      id: stored._id.toHexString(),
      savedAt: stored.savedAt.toISOString(),
      inputs: baseline,
      calculation: expectedCalculation,
    },
  });
});

test("AC-32: deletes the proposal payload and retains only its expiring save marker", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const requestId = randomUUID();
  const response = await request.post("/api/scenarios", {
    data: { inputs: baseline, requestId },
  });
  expect(response.status()).toBe(201);
  const { scenario } = await response.json();
  expect((await request.delete(`/api/scenarios/${scenario.id}`)).status()).toBe(
    204,
  );
  const remaining = await scenarios.findOne({ requestId });
  expect(remaining).toMatchObject({
    deletedAt: expect.any(Date),
    expiresAt: expect.any(Date),
  });
  expect(remaining).not.toHaveProperty("inputs");
  expect(remaining).not.toHaveProperty("calculation");
});

test("AC-21: rejects a fractional count without writing a snapshot", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const requestId = randomUUID();
  const response = await request.post("/api/scenarios", {
    data: { requestId, inputs: { ...baseline, employeeCount: "1.5" } },
  });

  expect(response.status()).toBe(422);
  expect(await response.json()).toMatchObject({
    error: {
      fieldErrors: { employeeCount: expect.stringMatching(/whole number/i) },
    },
  });
  expect(await scenarios.countDocuments({ requestId })).toBe(0);
});

test("rejects a client-supplied calculation without writing a snapshot", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const requestId = randomUUID();
  const response = await request.post("/api/scenarios", {
    data: {
      requestId,
      inputs: baseline,
      calculation: { totalExpenditure: "0.01" },
    },
  });

  expect(response.status()).toBe(422);
  expect(await scenarios.countDocuments({ requestId })).toBe(0);
});

test("requires a valid session before writing any document", async ({
  request,
  scenarios,
}) => {
  const requestId = randomUUID();
  const response = await request.post("/api/scenarios", {
    data: { requestId, inputs: baseline },
  });

  expect(response.status()).toBe(409);
  expect(await response.json()).toMatchObject({
    error: { code: "SESSION_REQUIRED" },
  });
  expect(await scenarios.countDocuments({ requestId })).toBe(0);
});

test("rejects a mismatched origin without writing a snapshot", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const requestId = randomUUID();
  const response = await request.post("/api/scenarios", {
    headers: { Origin: "https://example.test" },
    data: { requestId, inputs: baseline },
  });

  expect(response.status()).toBe(403);
  expect(await scenarios.countDocuments({ requestId })).toBe(0);
});

test("concurrent retries return the same snapshot and a changed replay conflicts", async ({
  request,
  scenarios,
}) => {
  await beginSession(request);
  const requestId = randomUUID();
  const data = { requestId, inputs: baseline };
  const responses = await Promise.all([
    request.post("/api/scenarios", { data }),
    request.post("/api/scenarios", { data }),
  ]);

  expect(responses.map((response) => response.status()).sort()).toEqual([
    200, 201,
  ]);
  const [first, second] = await Promise.all(
    responses.map((response) => response.json()),
  );
  expect(first).toEqual(second);
  expect(await scenarios.countDocuments({ requestId })).toBe(1);

  const replay = await request.post("/api/scenarios", {
    data: { requestId, inputs: { ...baseline, trainingHours: " 2.5 " } },
  });
  expect(replay.status()).toBe(200);
  expect(await replay.json()).toEqual(first);

  const conflict = await request.post("/api/scenarios", {
    data: { requestId, inputs: { ...baseline, employeeCount: "15" } },
  });
  expect(conflict.status()).toBe(409);
  expect(await conflict.json()).toMatchObject({
    error: { code: "SAVE_CONFLICT" },
  });
  expect(await scenarios.countDocuments({ requestId })).toBe(1);
});
