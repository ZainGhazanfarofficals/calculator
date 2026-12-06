import { expect, test } from "vitest";
import { baseline, maximum, minimum } from "../../../tests/fixtures/training";
import { trainingInputsSchema } from "./validation";

test.each([
  { label: "minimum", inputs: minimum },
  { label: "maximum", inputs: maximum },
])("accepts all inclusive $label values", ({ inputs }) => {
  expect(trainingInputsSchema.parse(inputs)).toEqual(inputs);
});

test("normalizes whitespace, leading zeroes, leading decimal points, and negative zero", () => {
  expect(
    trainingInputsSchema.parse({
      employeeCount: " 00012 ",
      trainingHours: " 2.5 ",
      employeeHourlyCost: ".50",
      instructorFee: "-0.00",
      materialsCostPerEmployee: "015.40",
      allocatedBudget: "2500",
    }),
  ).toEqual({ ...baseline, employeeHourlyCost: "0.50", instructorFee: "0.00" });
});

test.each([null, true, 1, "1e0", "1,000", "1.", "+1", "1.000"])(
  "rejects unsupported training duration input %j",
  (trainingHours) => {
    const result = trainingInputsSchema.safeParse({
      ...baseline,
      trainingHours,
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].path).toEqual(["trainingHours"]);
  },
);
