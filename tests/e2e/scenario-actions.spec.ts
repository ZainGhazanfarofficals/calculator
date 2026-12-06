import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  baseline,
  calculateButton,
  calculatorInput,
  fillCalculator,
  history,
  results,
  saveButton,
} from "./calculator-fixtures";
import type { TrainingInputs } from "../../src/lib/training/types";

test("AC-29: Clear resets the draft and its validation while keeping saved history", async ({
  page,
}) => {
  await page.goto("/");
  await fillCalculator(page);
  await calculateButton(page).click();
  await saveButton(page).click();
  await expect(history(page).getByRole("listitem")).toContainText("$1,922.55");
  await calculatorInput(page, "employeeCount").fill("1.5");
  await calculateButton(page).click();
  await expect(
    calculatorInput(page, "employeeCount"),
  ).toHaveAccessibleDescription(/whole number/i);

  await page.getByRole("button", { name: "Clear", exact: true }).click();

  for (const field of Object.keys(baseline) as (keyof TrainingInputs)[]) {
    await expect(calculatorInput(page, field)).toHaveValue("");
  }
  await expect(calculatorInput(page, "employeeCount")).toBeFocused();
  await expect(page.getByText(/whole number/i)).toHaveCount(0);
  await expect(results(page)).toHaveCount(0);
  await expect(saveButton(page)).toBeDisabled();
  await expect(history(page).getByRole("listitem")).toContainText("$1,922.55");
});

test("AC-30: a calculation started before Clear cannot update the new draft", async ({
  page,
}) => {
  await page.goto("/");
  await fillCalculator(page);
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const originalResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/calculate") &&
      response.request().postDataJSON().inputs.employeeCount === "12",
  );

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
    await calculateButton(page).click();
    await started.promise;
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await fillCalculator(page, { employeeCount: "15" });
    await calculateButton(page).click();
    await expect(results(page)).toContainText("$2,334.38");
  } finally {
    release.resolve();
  }
  await (await originalResponse).finished();
  await expect(results(page)).toContainText("$2,334.38");
  await expect(saveButton(page)).toBeEnabled();
});

test("AC-31, AC-33: Delete can be canceled or retried and removes only the selected scenario", async ({
  page,
}) => {
  await page.goto("/");
  await fillCalculator(page);
  await calculateButton(page).click();
  await saveButton(page).click();
  const rows = history(page).getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await calculatorInput(page, "employeeCount").fill("15");
  await calculateButton(page).click();
  await saveButton(page).click();
  await expect(rows).toHaveCount(2);
  const row = rows.filter({ hasText: "$1,922.55" });
  const remove = row.getByRole("button", { name: /delete scenario/i });
  await remove.click();
  const dialog = page.getByRole("dialog", { name: "Delete scenario?" });
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  await expect(cancel).toBeFocused();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await cancel.click();
  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();
  await expect(row).toContainText("$1,922.55");

  let initialFailure = true;
  await page.route("**/api/scenarios/*", async (route) => {
    if (route.request().method() !== "DELETE" || !initialFailure)
      return route.continue();
    initialFailure = false;
    await route.fulfill({
      status: 503,
      json: {
        error: {
          code: "STORAGE_UNAVAILABLE",
          message: "The scenario could not be deleted. Try again.",
        },
      },
    });
  });

  await remove.click();
  const confirm = dialog.getByRole("button", { name: "Delete scenario" });
  await confirm.click();
  await expect(dialog.getByRole("alert")).toContainText("could not be deleted");
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("$2,334.38");
  await expect(results(page)).toContainText("$2,334.38");
  await page.reload();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("$2,334.38");
});

test("a malformed delete acknowledgement keeps the saved scenario retryable", async ({
  page,
}) => {
  await page.goto("/");
  await fillCalculator(page);
  await calculateButton(page).click();
  await saveButton(page).click();
  const row = history(page).getByRole("listitem");
  await expect(row).toContainText("$1,922.55");
  await page.route(
    "**/api/scenarios/*",
    (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({
            status: 200,
            contentType: "application/json",
            body: "null",
          })
        : route.continue(),
    { times: 1 },
  );

  await row.getByRole("button", { name: /delete scenario/i }).click();
  const dialog = page.getByRole("dialog", { name: "Delete scenario?" });
  const confirm = dialog.getByRole("button", { name: "Delete scenario" });
  await confirm.click();
  await expect(dialog.getByRole("alert")).toContainText("could not be deleted");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(row).toContainText("$1,922.55");

  await row.getByRole("button", { name: /delete scenario/i }).click();
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(history(page)).toContainText("No saved scenarios yet.");
});
