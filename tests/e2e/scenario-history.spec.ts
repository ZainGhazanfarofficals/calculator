import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { Scenario, TrainingInputs } from "../../src/lib/training/types";

import { baseline } from "../fixtures/training";

function expectPrivate(response: APIResponse) {
  expect(response.headers()["cache-control"]).toMatch(/\bprivate\b/);
  expect(response.headers()["cache-control"]).toMatch(/\bno-store\b/);
}

async function beginSession(request: APIRequestContext) {
  const response = await request.get("/api/scenarios");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ items: [] });
  expect(response.headers()["set-cookie"]).toMatch(/^training_session=[^;]+/);
}

async function save(request: APIRequestContext, inputs: TrainingInputs) {
  const response = await request.post("/api/scenarios", {
    data: { inputs, requestId: randomUUID() },
  });
  expect(response.status()).toBe(201);
  const result = (await response.json()) as { scenario: Scenario };
  return result.scenario;
}

function summary(scenario: Scenario) {
  return {
    id: scenario.id,
    savedAt: scenario.savedAt,
    employeeCount: scenario.inputs.employeeCount,
    trainingHours: scenario.inputs.trainingHours,
    totalExpenditure: scenario.calculation.totalExpenditure,
  };
}

async function expectNotFound(response: APIResponse) {
  expect(response.status()).toBe(404);
  expect(response.headers()["content-type"]).toContain("application/json");
  expectPrivate(response);
  const payload: unknown = await response.json();
  expect(payload).toEqual({
    error: { code: expect.any(String), message: expect.any(String) },
  });
  return payload;
}

test("AC-23: returns the most recent 20 scenario summaries, newest first", async ({
  request,
}) => {
  await beginSession(request);
  const saved: Scenario[] = [];
  for (let count = 1; count <= 21; count++) {
    saved.push(
      await save(request, { ...baseline, employeeCount: String(count) }),
    );
  }

  const response = await request.get("/api/scenarios");
  expect(response.status()).toBe(200);
  expectPrivate(response);
  expect(await response.json()).toEqual({
    items: saved.slice(1).reverse().map(summary),
  });

  const newest = await request.get(`/api/scenarios/${saved[20].id}`);
  expect(newest.status()).toBe(200);
  expect(await newest.json()).toMatchObject({
    scenario: {
      inputs: { employeeCount: "21" },
      calculation: { totalExpenditure: "3158.03" },
    },
  });

  const earlier = await request.get(`/api/scenarios/${saved[0].id}`);
  const malformed = await request.get("/api/scenarios/not-an-object-id");
  expect(await expectNotFound(earlier)).toEqual(
    await expectNotFound(malformed),
  );
  expect((await request.delete(`/api/scenarios/${saved[0].id}`)).status()).toBe(
    404,
  );
  expect(
    (await request.delete(`/api/scenarios/${saved[20].id}`)).status(),
  ).toBe(204);
  const afterRemoval = await request.get("/api/scenarios");
  expect(await afterRemoval.json()).toEqual({
    items: saved.slice(0, 20).reverse().map(summary),
  });
});

test("AC-22: retrieves the saved inputs and result after a new calculation", async ({
  request,
}) => {
  await beginSession(request);
  const snapshot = await save(request, baseline);

  const recalculated = await request.post("/api/calculate", {
    data: { inputs: { ...baseline, employeeCount: "15" } },
  });
  expect(recalculated.status()).toBe(200);
  expect(await recalculated.json()).toMatchObject({
    calculation: { totalExpenditure: "2334.38" },
  });

  const saved = await request.get(`/api/scenarios/${snapshot.id}`);
  expect(saved.status()).toBe(200);
  expectPrivate(saved);
  const result = await saved.json();
  expect(result).toEqual({ scenario: snapshot });
  expect(result).toMatchObject({
    scenario: {
      inputs: baseline,
      calculation: { totalExpenditure: "1922.55" },
    },
  });
});

test("AC-24, AC-25: the same scenario is private to its owning session", async ({
  request,
  playwright,
  baseURL,
}) => {
  await beginSession(request);
  const snapshot = await save(request, baseline);
  const path = `/api/scenarios/${snapshot.id}`;
  const otherSession = await playwright.request.newContext({ baseURL });

  try {
    const noCookie = await otherSession.get(path);
    await beginSession(otherSession);

    const emptyHistory = await otherSession.get("/api/scenarios");
    expect(emptyHistory.status()).toBe(200);
    expect(await emptyHistory.json()).toEqual({ items: [] });

    const otherCookie = await otherSession.get(path);
    expect(await expectNotFound(otherCookie)).toEqual(
      await expectNotFound(noCookie),
    );

    const ownerHistory = await request.get("/api/scenarios");
    expect(ownerHistory.status()).toBe(200);
    expect(await ownerHistory.json()).toEqual({ items: [summary(snapshot)] });
  } finally {
    await otherSession.dispose();
  }
});
