import { expect, test } from "vitest";
import { readJsonBody, validationError } from "./http";

function jsonRequest(body: Uint8Array<ArrayBuffer>) {
  return new Request("http://localhost/api/calculate", {
    method: "POST",
    headers: { "Content-Type": "Application/JSON; charset=UTF-8" },
    body,
  });
}

test("enforces the exact byte limit for multibyte JSON without a length header", async () => {
  const encoder = new TextEncoder();
  const value = "é".repeat(2047);
  const atLimit = jsonRequest(encoder.encode(JSON.stringify(value)));
  expect(atLimit.headers.has("content-length")).toBe(false);
  await expect(readJsonBody(atLimit)).resolves.toEqual({ ok: true, value });

  const beyondLimit = await readJsonBody(
    jsonRequest(encoder.encode(JSON.stringify(`${value}é`))),
  );
  expect(beyondLimit.ok).toBe(false);
  if (!beyondLimit.ok) expect(beyondLimit.response.status).toBe(413);
});

test("rejects malformed UTF-8 as invalid JSON", async () => {
  const result = await readJsonBody(
    jsonRequest(Uint8Array.of(34, 0xc3, 0x28, 34)),
  );
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.response.status).toBe(400);
    expect(await result.response.json()).toMatchObject({
      error: { code: "INVALID_JSON" },
    });
  }
});

test("returns the first actionable validation message for each field", async () => {
  const response = validationError([
    { path: ["inputs", "employeeCount"], message: "Enter a whole number." },
    { path: ["inputs", "employeeCount"], message: "Second issue" },
    { path: ["requestId"], message: "Invalid save ID." },
    { path: [], message: "Unexpected field" },
  ]);
  expect(response.status).toBe(422);
  expect(await response.json()).toMatchObject({
    error: {
      code: "VALIDATION_ERROR",
      fieldErrors: {
        employeeCount: "Enter a whole number.",
        requestId: "Invalid save ID.",
      },
    },
  });
});
