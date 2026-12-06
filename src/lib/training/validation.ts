import Decimal from "decimal.js";
import { z } from "zod";
import type { TrainingInputs } from "./types";

function requiredText(label: string) {
  const required = `${label} is required.`;

  return z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? required
          : `${label} must be entered as text.`,
    })
    .trim()
    .min(1, required);
}

const employeeCount = requiredText("Employee count").transform(
  (value, context) => {
    if (!/^\d+$/.test(value)) {
      context.addIssue({
        code: "custom",
        message: "Enter a whole number of employees.",
      });
      return z.NEVER;
    }

    const count = Number(value);
    if (count < 1 || count > 10_000) {
      context.addIssue({
        code: "custom",
        message: "Enter between 1 and 10,000 employees.",
      });
      return z.NEVER;
    }

    return String(count);
  },
);

function decimalField(label: string, minimum: string, maximum: string) {
  return requiredText(label).transform((value, context) => {
    if (!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) {
      context.addIssue({
        code: "custom",
        message: `${label} must be a plain decimal number.`,
      });
      return z.NEVER;
    }

    if ((value.split(".")[1]?.length ?? 0) > 2) {
      context.addIssue({
        code: "custom",
        message: `${label} can have at most two decimal places.`,
      });
      return z.NEVER;
    }

    const decimal = new Decimal(value);
    if (decimal.lt(minimum) || decimal.gt(maximum)) {
      context.addIssue({
        code: "custom",
        message: `${label} must be between ${minimum} and ${maximum}.`,
      });
      return z.NEVER;
    }

    return decimal.toFixed(2);
  });
}

export const trainingInputsSchema = z.strictObject({
  employeeCount,
  trainingHours: decimalField("Training duration", "0.01", "1000.00"),
  employeeHourlyCost: decimalField(
    "Employee hourly cost",
    "0.00",
    "1000000.00",
  ),
  instructorFee: decimalField("Instructor fee", "0.00", "1000000.00"),
  materialsCostPerEmployee: decimalField(
    "Materials cost per employee",
    "0.00",
    "1000000.00",
  ),
  allocatedBudget: decimalField("Allocated budget", "0.00", "1000000.00"),
}) satisfies z.ZodType<TrainingInputs>;
