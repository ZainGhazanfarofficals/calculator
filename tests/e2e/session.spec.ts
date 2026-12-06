import { expect, test, type APIResponse } from "@playwright/test";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { testSessionSecret } from "../fixtures/session";
import { baseline } from "../fixtures/training";

async function expectNewSession(response: APIResponse) {
  expect(response.status()).toBe(200);
  await expect(response.json()).resolves.toEqual({ items: [] });

  const headers = response.headers();
  const cookie = headers["set-cookie"];
  expect(headers["cache-control"]).toMatch(/\bprivate\b/);
  expect(headers["cache-control"]).toMatch(/\bno-store\b/);
  expect(cookie).toMatch(/^training_session=[^;]+/);
  expect(cookie).toMatch(/;\s*Path=\/api\/scenarios(?:;|$)/i);
  expect(cookie).toMatch(/;\s*HttpOnly(?:;|$)/i);
  expect(cookie).toMatch(/;\s*SameSite=Lax(?:;|$)/i);
  expect(cookie).not.toMatch(/;\s*(?:Domain|Expires|Max-Age)=/i);
}

test("bootstraps private empty history without a cookie or database", async ({
  request,
}) => {
  const response = await request.get("/api/scenarios");
  await expectNewSession(response);
});

test("replaces an invalid cookie with a new anonymous session", async ({
  request,
}) => {
  const response = await request.get("/api/scenarios", {
    headers: { Cookie: "training_session=not-a-signed-token" },
  });
  await expectNewSession(response);
  expect(response.headers()["set-cookie"]).not.toContain("not-a-signed-token");
});

test("an expired but correctly signed cookie cannot read, save, or delete", async ({
  request,
}) => {
  const id = randomBytes(32).toString("base64url");
  const payload = `${id}.946684800000`;
  const signature = createHmac("sha256", testSessionSecret)
    .update(payload)
    .digest("base64url");
  const token = `${payload}.${signature}`;
  const headers = { Cookie: `training_session=${token}` };
  const path = "/api/scenarios/000000000000000000000001";

  expect((await request.get(path, { headers })).status()).toBe(404);
  expect((await request.delete(path, { headers })).status()).toBe(404);
  const save = await request.post("/api/scenarios", {
    headers,
    data: { inputs: baseline, requestId: randomUUID() },
  });
  expect(save.status()).toBe(409);
  expect(await save.json()).toMatchObject({
    error: { code: "SESSION_REQUIRED" },
  });

  const replacement = await request.get("/api/scenarios", { headers });
  await expectNewSession(replacement);
  expect(replacement.headers()["set-cookie"]).not.toContain(token);
});
