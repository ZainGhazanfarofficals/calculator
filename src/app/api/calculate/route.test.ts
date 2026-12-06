import { describe, expect, test } from "vitest";
import {
  baseline,
  baselineCalculation,
  financialCases,
  trainingFields as fields,
} from "../../../../tests/fixtures/training";
import type { TrainingInputs } from "../../../lib/training/types";
import { POST as submit } from "./route";

const url = "http://localhost/api/calculate";
const moneyFields = [
  "employeeHourlyCost",
  "instructorFee",
  "materialsCostPerEmployee",
  "allocatedBudget",
] as const;

function postJson(payload: unknown) {
  return submit(
    new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
    }),
  );
}

async function expectError(response: Response, status: number) {
  expect(response.status).toBe(status);
  const body: unknown = await response.json();
  expect(body).toMatchObject({
    error: {
      code: expect.stringMatching(/\S/),
      message: expect.stringMatching(/\S/),
    },
  });
  expect(body).not.toHaveProperty("calculation");
  return body;
}

async function expectInvalidField(
  inputs: unknown,
  field: keyof TrainingInputs,
  message = /\S/,
) {
  const body = await expectError(await postJson({ inputs }), 422);
  expect(body).toMatchObject({
    error: { fieldErrors: { [field]: expect.stringMatching(message) } },
  });
}

describe("POST /api/calculate", () => {
  test("AC-01: returns the approved baseline without a session cookie", async () => {
    const response = await postJson({ inputs: baseline });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ calculation: baselineCalculation });
  });

  test.each(financialCases)(
    "$criterion: serves the expected result when it $name",
    async ({ inputs, expected }) => {
      const response = await postJson({ inputs });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ calculation: expected });
    },
  );

  test("accepts trimmed decimal strings, leading zeroes, and a leading decimal point", async () => {
    const response = await postJson({
      inputs: {
        employeeCount: " 0001 ",
        trainingHours: " .50 ",
        employeeHourlyCost: " 10.25 ",
        instructorFee: "0",
        materialsCostPerEmployee: ".50",
        allocatedBudget: " 10 ",
      },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      calculation: {
        employeeTimeCost: "5.13",
        totalExpenditure: "5.63",
        budgetRemaining: "4.37",
        budgetUtilizationPercent: "56.30",
      },
    });
  });

  test.each(fields)("AC-04: reports missing %s as required", async (field) => {
    const inputs: Partial<TrainingInputs> = { ...baseline };
    delete inputs[field];
    await expectInvalidField(inputs, field, /required/i);
  });

  test.each(fields)("AC-04: reports blank %s as required", async (field) => {
    await expectInvalidField(
      { ...baseline, [field]: "  " },
      field,
      /required/i,
    );
  });

  test("AC-05: rejects nonnumeric hourly cost", async () => {
    await expectInvalidField(
      { ...baseline, employeeHourlyCost: "abc" },
      "employeeHourlyCost",
    );
  });

  test("AC-06: rejects fractional headcount as requiring a whole number", async () => {
    await expectInvalidField(
      { ...baseline, employeeCount: "1.5" },
      "employeeCount",
      /whole/i,
    );
  });

  test.each(["0", "10001"])(
    "AC-07: rejects count %s with the allowed range",
    async (employeeCount) => {
      await expectInvalidField(
        { ...baseline, employeeCount },
        "employeeCount",
        /\b1\b.*10[,. ]?000/,
      );
    },
  );

  test.each(["0", "1000.01", "1.001"])(
    "AC-08: rejects duration %s",
    async (trainingHours) => {
      await expectInvalidField({ ...baseline, trainingHours }, "trainingHours");
    },
  );

  describe.each(moneyFields)("monetary field %s", (field) => {
    test.each(["-0.01", "1000000.01", "0.001"])(
      "AC-09: rejects %s",
      async (value) => {
        await expectInvalidField({ ...baseline, [field]: value }, field);
      },
    );
  });

  test.each(["2e1", "1,000", 12])(
    "rejects unsupported headcount representation %j",
    async (employeeCount) => {
      await expectInvalidField({ ...baseline, employeeCount }, "employeeCount");
    },
  );

  test("rejects unknown fields in the request and in inputs", async () => {
    await expectError(
      await postJson({
        inputs: baseline,
        calculation: { totalExpenditure: "0.01" },
      }),
      422,
    );
    await expectError(
      await postJson({ inputs: { ...baseline, currency: "EUR" } }),
      422,
    );
  });

  test("AC-10: accepts corrected inputs after a failed calculation", async () => {
    await expectInvalidField(
      { ...baseline, employeeCount: "1.5" },
      "employeeCount",
    );
    const response = await postJson({ inputs: baseline });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      calculation: { totalExpenditure: "1922.55", costPerEmployee: "160.21" },
    });
  });

  test("rejects a malformed JSON body with 400", async () => {
    await expectError(
      await submit(
        new Request(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: '{"inputs":',
        }),
      ),
      400,
    );
  });

  test("rejects a non-JSON content type with 415", async () => {
    await expectError(
      await submit(
        new Request(url, {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({ inputs: baseline }),
        }),
      ),
      415,
    );
  });

  test("accepts a valid JSON body of exactly 4096 bytes", async () => {
    const response = await submit(
      new Request(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputs: baseline }).padEnd(4096, " "),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      calculation: { totalExpenditure: "1922.55" },
    });
  });

  test("rejects a streamed body above 4096 bytes without a length header", async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(JSON.stringify({ inputs: baseline })),
        );
        controller.enqueue(encoder.encode(" ".repeat(4096)));
        controller.close();
      },
    });
    const init: RequestInit & { duplex: "half" } = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      duplex: "half",
    };
    const request = new Request(url, init);

    expect(request.headers.has("Content-Length")).toBe(false);
    await expectError(await submit(request), 413);
  });
});
