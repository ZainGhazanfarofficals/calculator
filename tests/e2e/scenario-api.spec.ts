import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { baseline } from "../fixtures/training";

const transportCases = [
  {
    name: "malformed JSON",
    type: "application/json",
    body: "{",
    status: 400,
    code: "INVALID_JSON",
  },
  {
    name: "an empty JSON body",
    type: "application/json",
    body: "",
    status: 400,
    code: "INVALID_JSON",
  },
  {
    name: "a non-JSON media type",
    type: "text/plain",
    body: "{}",
    status: 415,
    code: "UNSUPPORTED_MEDIA_TYPE",
  },
  {
    name: "a body larger than 4 KiB",
    type: "application/json",
    body: " ".repeat(4097),
    status: 413,
    code: "BODY_TOO_LARGE",
  },
];

for (const row of transportCases) {
  test(`save rejects ${row.name} with ${row.status}`, async ({ request }) => {
    const response = await request.post("/api/scenarios", {
      headers: { "Content-Type": row.type },
      // A string with a JSON content type can be serialized again by Playwright.
      data: Buffer.from(row.body),
    });
    expect(response.status()).toBe(row.status);
    expect(response.headers()["cache-control"]).toBe("private, no-store");
    expect(await response.json()).toEqual({
      error: { code: row.code, message: expect.any(String) },
    });
  });
}

test("save requires a UUID v4 and does not persist an invalid request", async ({
  request,
}) => {
  expect((await request.get("/api/scenarios")).status()).toBe(200);
  const invalid = await request.post("/api/scenarios", {
    data: {
      inputs: baseline,
      requestId: "00000000-0000-1000-8000-000000000001",
    },
  });
  expect(invalid.status()).toBe(422);
  expect(await invalid.json()).toMatchObject({
    error: {
      code: "VALIDATION_ERROR",
      fieldErrors: { requestId: expect.any(String) },
    },
  });
  const history = await request.get("/api/scenarios");
  expect(history.status()).toBe(200);
  expect(await history.json()).toEqual({ items: [] });

  const valid = await request.post("/api/scenarios", {
    data: { inputs: baseline, requestId: randomUUID() },
  });
  expect(valid.status()).toBe(201);
});

test("AC-32: only the owning session can delete a scenario and deletion is safe to retry", async ({
  request,
  playwright,
  baseURL,
}) => {
  const other = await playwright.request.newContext({ baseURL });
  try {
    expect((await request.get("/api/scenarios")).status()).toBe(200);
    const data = { inputs: baseline, requestId: randomUUID() };
    const saved = await request.post("/api/scenarios", { data });
    expect(saved.status()).toBe(201);
    const { scenario } = await saved.json();
    const url = `/api/scenarios/${scenario.id}`;

    expect((await other.delete(url)).status()).toBe(404);
    expect((await other.get("/api/scenarios")).status()).toBe(200);
    expect((await other.delete(url)).status()).toBe(404);
    expect(
      (
        await request.delete(url, {
          headers: { Origin: "https://example.com" },
        })
      ).status(),
    ).toBe(403);
    expect((await request.get(url)).status()).toBe(200);

    const removed = await request.delete(url);
    expect(removed.status()).toBe(204);
    expect(removed.headers()["cache-control"]).toBe("private, no-store");
    expect((await request.get(url)).status()).toBe(404);
    expect((await request.delete(url)).status()).toBe(204);
    expect((await other.delete(url)).status()).toBe(404);
    const replay = await request.post("/api/scenarios", { data });
    expect(replay.status()).toBe(409);
    expect(await replay.json()).toMatchObject({
      error: { code: "SCENARIO_DELETED" },
    });
    expect(await (await request.get("/api/scenarios")).json()).toEqual({
      items: [],
    });
  } finally {
    await other.dispose();
  }
});
