import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fillCalculator, history } from "./calculator-fixtures";

const employeeCount = (page: Page) => page.getByLabel(/^employee count/i);
const calculate = (page: Page) =>
  page.getByRole("button", { name: "Calculate", exact: true });
const results = (page: Page) =>
  page.getByRole("region", { name: /calculation results/i });
const outdated = (page: Page) => page.getByText(/out\s*of\s*date|outdated/i);

async function fillProposal(page: Page) {
  await employeeCount(page).fill("12");
  await page.getByLabel(/^training duration/i).fill("2.50");
  await page.getByLabel(/^employee hourly cost/i).fill("48.75");
  await page.getByLabel(/^instructor fee/i).fill("275.25");
  await page.getByLabel(/^materials cost per employee/i).fill("15.40");
  await page.getByLabel(/^allocated budget/i).fill("2500.00");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(calculate(page)).toBeVisible();
});

test("AC-01, AC-14: calculates and explains the baseline proposal", async ({
  page,
}) => {
  await fillProposal(page);
  await expect(results(page)).toHaveCount(0);
  await calculate(page).click();

  const result = results(page);
  await expect(result).toContainText("$1,462.50");
  await expect(result).toContainText("$184.80");
  await expect(result).toContainText("$275.25");
  await expect(result).toContainText("$1,922.55");
  await expect(result).toContainText("$160.21");
  await expect(result).toContainText("$577.45");
  await expect(result).toContainText("76.90%");
  await expect(result).toContainText(/under budget/i);
});

test("AC-02: marks edited results as outdated until explicitly recalculated", async ({
  page,
}) => {
  await fillProposal(page);
  await calculate(page).click();
  await expect(results(page)).toContainText("$1,922.55");

  await employeeCount(page).fill("15");
  await expect(outdated(page)).toBeVisible();
  await expect(results(page)).toContainText("$1,922.55");

  await calculate(page).click();
  await expect(results(page)).toContainText("$2,334.38");
  await expect(results(page)).toContainText("$155.63");
  await expect(results(page)).toContainText("$165.62");
  await expect(results(page)).toContainText("93.38%");
  await expect(outdated(page)).toHaveCount(0);
});

test("AC-06, AC-10: associates the validation error and retains other inputs", async ({
  page,
}) => {
  await fillProposal(page);
  await employeeCount(page).fill("1.5");
  await calculate(page).click();

  await expect(employeeCount(page)).toHaveAttribute("aria-invalid", "true");
  await expect(employeeCount(page)).toHaveAccessibleDescription(
    /whole number/i,
  );
  await expect(employeeCount(page)).toHaveValue("1.5");
  await expect(page.getByLabel(/^training duration/i)).toHaveValue("2.50");
  await expect(page.getByLabel(/^allocated budget/i)).toHaveValue("2500.00");
  await expect(results(page)).toHaveCount(0);

  await employeeCount(page).fill("12");
  await calculate(page).click();
  await expect(results(page)).toContainText("$1,922.55");
  await expect(employeeCount(page)).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/whole number/i)).toHaveCount(0);
});

test("AC-18: keeps the dollar comparison when zero budget has no utilization", async ({
  page,
}) => {
  await fillProposal(page);
  await page.getByLabel(/^allocated budget/i).fill("0.00");
  await calculate(page).click();

  await expect(results(page)).toContainText("$1,922.55");
  await expect(results(page)).toContainText(/over budget/i);
  await expect(results(page)).toContainText("N/A");
});

test("a delayed result cannot become current after another edit", async ({
  page,
}) => {
  await fillProposal(page);
  await calculate(page).click();
  await expect(results(page)).toContainText("$1,922.55");

  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await page.route(
    "**/api/calculate",
    async (route) => {
      started.resolve();
      await release.promise;
      await route.continue();
    },
    { times: 1 },
  );

  try {
    await employeeCount(page).fill("15");
    await calculate(page).click();
    await started.promise;
    await expect(
      page.getByRole("button", { name: /calculating/i }),
    ).toBeDisabled();

    await employeeCount(page).fill("16");
    await expect(outdated(page)).toBeVisible();
  } finally {
    release.resolve();
  }

  await expect(calculate(page)).toBeEnabled();
  await expect(employeeCount(page)).toHaveValue("16");
  await expect(outdated(page)).toBeVisible();
});

test("supports keyboard calculation and passes axe with results and validation errors", async ({
  page,
}) => {
  await fillProposal(page);
  await page.getByLabel(/^allocated budget/i).press("Enter");
  await expect(results(page)).toContainText("$1,922.55");
  const analyze = () =>
    new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
  expect((await analyze()).violations).toEqual([]);

  await employeeCount(page).fill("1.5");
  await employeeCount(page).press("Enter");
  await expect(employeeCount(page)).toHaveAccessibleDescription(
    /whole number/i,
  );
  await expect(outdated(page)).toBeVisible();
  expect((await analyze()).violations).toEqual([]);
});

test("AC-03: displays very large amounts and percentages on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await fillCalculator(page, {
    employeeCount: "10000",
    trainingHours: "1000",
    employeeHourlyCost: "1000000",
    instructorFee: "1000000",
    materialsCostPerEmployee: "1000000",
    allocatedBudget: "0.01",
  });
  await calculate(page).click();
  await expect(results(page)).toContainText("$10,010,001,000,000.00");
  await expect(results(page)).toContainText("100,100,010,000,000,000.00%");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("hydrates and calculates without React hydration errors in a clean browser", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (/\bhydrat(?:e|ed|ion|ing)\b|Minified React error #418/i.test(text))
      errors.push(text);
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.reload();
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-locator-client-url",
    /.+/,
  );
  await expect(history(page)).toContainText(/no saved scenarios/i);
  await fillCalculator(page);
  await calculate(page).click();
  await expect(results(page)).toContainText("$1,922.55");
  expect(errors).toEqual([]);
});

test("retains the draft and permits retry after an incomplete calculation response", async ({
  page,
}) => {
  await fillCalculator(page);
  await page.route(
    "**/api/calculate",
    (route) =>
      route.fulfill({ json: { calculation: { totalExpenditure: "1922.55" } } }),
    { times: 1 },
  );

  await calculate(page).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Calculation is unavailable" }),
  ).toBeVisible();
  await expect(employeeCount(page)).toHaveValue("12");
  await expect(results(page)).toHaveCount(0);

  await calculate(page).click();
  await expect(results(page)).toContainText("$1,922.55");
});

test("retains the inputs and permits retry if the calculation request stalls", async ({
  page,
}) => {
  await fillCalculator(page);
  const release = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<void>();
  await page.route(
    "**/api/calculate",
    async (route) => {
      await release.promise;
      await route.abort().catch(() => undefined);
      cancelled.resolve();
    },
    { times: 1 },
  );

  try {
    await calculate(page).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Calculation is unavailable" }),
    ).toBeVisible({ timeout: 12_000 });
    await expect(employeeCount(page)).toHaveValue("12");
  } finally {
    release.resolve();
  }
  await cancelled.promise;
  await calculate(page).click();
  await expect(results(page)).toContainText("$1,922.55");
});
