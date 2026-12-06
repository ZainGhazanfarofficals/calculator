import type { Page } from "@playwright/test";
import type { TrainingInputs } from "../../src/lib/training/types";

import { baseline } from "../fixtures/training";

export { baseline };

const labels: Record<keyof TrainingInputs, RegExp> = {
  employeeCount: /^employee count/i,
  trainingHours: /^training duration/i,
  employeeHourlyCost: /^employee hourly cost/i,
  instructorFee: /^instructor fee/i,
  materialsCostPerEmployee: /^materials cost per employee/i,
  allocatedBudget: /^allocated budget/i,
};

export function calculatorInput(page: Page, field: keyof TrainingInputs) {
  return page.getByLabel(labels[field]);
}

export async function fillCalculator(
  page: Page,
  overrides: Partial<TrainingInputs> = {},
) {
  const inputs = { ...baseline, ...overrides };
  for (const field of Object.keys(inputs) as (keyof TrainingInputs)[]) {
    await calculatorInput(page, field).fill(inputs[field]);
  }
}

export const calculateButton = (page: Page) =>
  page.getByRole("button", { name: "Calculate", exact: true });
export const saveButton = (page: Page) =>
  page.getByRole("button", { name: "Save Scenario", exact: true });
export const results = (page: Page) =>
  page.getByRole("region", { name: "Calculation results" });
export const history = (page: Page) =>
  page.getByRole("region", { name: "Scenario history" });
