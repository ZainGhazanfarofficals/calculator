import { expect, test, type Locator } from "@playwright/test";
import type { TrainingInputs } from "../../src/lib/training/types";
import { baseline, financialCases, trainingFields } from "../fixtures/training";
import {
  calculateButton,
  calculatorInput,
  fillCalculator,
  results,
  saveButton,
} from "./calculator-fixtures";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

for (const missing of trainingFields) {
  test(`AC-04: marks blank ${missing} as required and retains the other inputs`, async ({
    page,
  }) => {
    const proposal = { ...baseline, [missing]: "" };
    await fillCalculator(page, proposal);
    await calculateButton(page).click();

    await expect(calculatorInput(page, missing)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(calculatorInput(page, missing)).toHaveAccessibleDescription(
      /required/i,
    );
    for (const field of trainingFields) {
      await expect(calculatorInput(page, field)).toHaveValue(proposal[field]);
    }
    await expect(results(page)).toHaveCount(0);
    await expect(saveButton(page)).toBeDisabled();
  });
}

const moneyFields = [
  "employeeHourlyCost",
  "instructorFee",
  "materialsCostPerEmployee",
  "allocatedBudget",
] as const;
const invalid: {
  criterion: string;
  field: keyof TrainingInputs;
  input: string;
  message: RegExp;
}[] = [
  {
    criterion: "AC-05",
    field: "employeeHourlyCost",
    input: "abc",
    message: /plain decimal/i,
  },
  {
    criterion: "AC-06",
    field: "employeeCount",
    input: "1.5",
    message: /whole number/i,
  },
  ...["0", "10001"].map((input) => ({
    criterion: "AC-07",
    field: "employeeCount" as const,
    input,
    message: /between 1 and 10,000/i,
  })),
  ...["0", "1000.01", "1.001"].map((input) => ({
    criterion: "AC-08",
    field: "trainingHours" as const,
    input,
    message:
      input === "1.001" ? /two decimal places/i : /between 0\.01 and 1000\.00/i,
  })),
  ...moneyFields.flatMap((field) =>
    ["-0.01", "1000000.01", "0.001"].map((input) => ({
      criterion: "AC-09",
      field,
      input,
      message:
        input === "0.001"
          ? /two decimal places/i
          : /between 0\.00 and 1000000\.00/i,
    })),
  ),
];

for (const { criterion, field, input, message } of invalid) {
  test(`${criterion}: rejects ${field} value ${input} in the form`, async ({
    page,
  }) => {
    await fillCalculator(page, { [field]: input });
    await calculateButton(page).click();

    await expect(calculatorInput(page, field)).toHaveAccessibleDescription(
      message,
    );
    await expect(calculatorInput(page, field)).toHaveValue(input);
    await expect(results(page)).toHaveCount(0);
    await expect(saveButton(page)).toBeDisabled();
  });
}

const budgetLabels = {
  under: "Under budget",
  at: "At budget",
  over: "Over budget",
};
const usd = (fixedAmount: string) =>
  fixedAmount.startsWith("-") ? `−$${fixedAmount.slice(1)}` : `$${fixedAmount}`;

function resultValue(result: Locator, label: string) {
  return result
    .locator("dt")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator("xpath=following-sibling::dd");
}

for (const { criterion, name, inputs, expected } of financialCases) {
  test(`${criterion}: ${name} in the browser`, async ({ page }) => {
    await fillCalculator(page, inputs);
    await calculateButton(page).click();

    const result = results(page);
    const summary = result
      .getByText("Total expenditure", { exact: true })
      .locator("../..");
    await expect(
      summary.getByText(usd(expected.totalExpenditure), { exact: true }),
    ).toBeVisible();
    await expect(
      summary.getByText(budgetLabels[expected.budgetStatus], { exact: true }),
    ).toBeVisible();
    await expect(resultValue(result, "Employee time")).toHaveText(
      usd(expected.employeeTimeCost),
    );
    await expect(resultValue(result, "Average cost per employee")).toHaveText(
      usd(expected.costPerEmployee),
    );
    await expect(resultValue(result, "Budget remaining")).toHaveText(
      usd(expected.budgetRemaining),
    );
    await expect(resultValue(result, "Budget utilization")).toHaveText(
      expected.budgetUtilizationPercent === null
        ? "N/A"
        : `${expected.budgetUtilizationPercent}%`,
    );
  });
}
