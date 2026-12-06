import { expect, test } from "@playwright/test";
import {
  calculateButton,
  calculatorInput,
  fillCalculator,
  history,
  results,
  saveButton,
} from "./calculator-fixtures";

test("AC-26–28: live MongoDB outage preserves calculation through failed save and history requests", async ({
  page,
}, testInfo) => {
  expect(testInfo.config.metadata.mongoUri).toBe("mongodb://127.0.0.1:1");
  await page.goto("/");
  await expect(history(page)).toContainText(/no saved scenarios/i);
  await fillCalculator(page);
  await calculateButton(page).click();
  await expect(results(page)).toContainText("$1,922.55");
  await expect(results(page)).toContainText("$160.21");
  await expect(results(page)).toContainText("$577.45");

  const save = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/scenarios") &&
      response.request().method() === "POST",
  );
  await saveButton(page).click();
  expect((await save).status()).toBe(503);
  await expect(
    page
      .getByRole("main")
      .getByRole("alert")
      .filter({ hasText: "Saving is unavailable" }),
  ).toBeVisible();
  await expect(page.getByText(/scenario saved/i)).toHaveCount(0);
  await expect(calculatorInput(page, "employeeCount")).toHaveValue("12");
  await expect(results(page)).toContainText("$1,922.55");

  await page.reload();
  await expect(history(page).getByRole("alert")).toContainText(
    "Scenario history is unavailable",
  );
  await fillCalculator(page, { employeeCount: "15" });
  await calculateButton(page).click();
  await expect(results(page)).toContainText("$2,334.38");

  const retry = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/scenarios") &&
      response.request().method() === "GET",
  );
  await history(page).getByRole("button", { name: "Retry history" }).click();
  expect((await retry).status()).toBe(503);
  await expect(history(page)).not.toContainText(/no saved scenarios/i);
  await expect(calculatorInput(page, "employeeCount")).toHaveValue("15");
  await expect(results(page)).toContainText("$2,334.38");
});

test("detail and delete report retryable API errors during the live MongoDB outage", async ({
  request,
}) => {
  expect((await request.get("/api/scenarios")).status()).toBe(200);
  const path = "/api/scenarios/000000000000000000000001";
  const detail = await request.get(path);
  const deletion = await request.delete(path);

  for (const response of [detail, deletion]) {
    expect(response.status()).toBe(503);
    expect(response.headers()["cache-control"]).toBe("private, no-store");
    expect(await response.json()).toEqual({
      error: {
        code: "STORAGE_UNAVAILABLE",
        message: expect.stringMatching(/try again/i),
      },
    });
  }
});
