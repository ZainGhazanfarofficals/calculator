import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { Scenario } from "../../src/lib/training/types";
import {
  baseline,
  calculateButton,
  calculatorInput,
  fillCalculator,
  history,
  results,
  saveButton,
} from "./calculator-fixtures";

async function calculateBaseline(page: Page) {
  await fillCalculator(page);
  await calculateButton(page).click();
  await expect(results(page)).toContainText("$1,922.55");
}

test("refreshes another tab's saved history while keeping the current proposal", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(history(page)).toContainText(/no saved scenarios/i);
  await fillCalculator(page, { employeeCount: "15" });
  await calculateButton(page).click();
  await expect(results(page)).toContainText("$2,334.38");

  const saved = await context.request.post("/api/scenarios", {
    data: { inputs: baseline, requestId: randomUUID() },
  });
  expect(saved.status()).toBe(201);
  const { scenario } = (await saved.json()) as { scenario: Scenario };
  await history(page)
    .getByRole("button", { name: "Refresh history", exact: true })
    .click({ timeout: 3_000 });
  const row = history(page).getByRole("listitem");
  await expect(row).toContainText("$1,922.55");

  expect(
    (await context.request.delete(`/api/scenarios/${scenario.id}`)).status(),
  ).toBe(204);
  await row.getByRole("button", { name: /open/i }).click();
  await expect(history(page)).toContainText(/no saved scenarios/i);
  await expect(calculatorInput(page, "employeeCount")).toHaveValue("15");
  await expect(results(page)).toContainText("$2,334.38");
});

test("AC-19, AC-20, AC-22: saves explicitly and reopens the original snapshot after reload", async ({
  page,
}) => {
  await page.goto("/");
  await expect(saveButton(page)).toBeDisabled();
  await expect(history(page)).toContainText(/no saved scenarios/i);

  await calculateBaseline(page);
  await saveButton(page).click();
  await expect(page.getByText(/scenario saved/i)).toBeVisible();

  const row = history(page)
    .getByRole("listitem")
    .filter({ hasText: "$1,922.55" });
  await expect(row).toContainText(/12 employees/i);
  await calculatorInput(page, "employeeCount").fill("15");
  await expect(saveButton(page)).toBeDisabled();
  await calculateButton(page).click();
  await expect(results(page)).toContainText("$2,334.38");
  await expect(history(page).getByRole("listitem")).toHaveCount(1);

  await page.reload();
  await row.getByRole("button", { name: /open/i }).click();
  await expect(calculatorInput(page, "employeeCount")).toHaveValue("12");
  await expect(calculatorInput(page, "trainingHours")).toHaveValue("2.50");
  await expect(results(page)).toContainText("$1,922.55");
  await expect(results(page).getByRole("heading")).toBeFocused();
  await expect(history(page).getByRole("listitem")).toHaveCount(1);
});

test("AC-27: keeps the calculation after a failed save and retries the same attempt", async ({
  page,
}) => {
  await page.goto("/");
  await expect(history(page)).toContainText(/no saved scenarios/i);
  await calculateBaseline(page);

  const requestIds: string[] = [];
  await page.route("**/api/scenarios", async (route) => {
    if (route.request().method() !== "POST") return route.continue();

    requestIds.push(route.request().postDataJSON().requestId as string);
    if (requestIds.length > 1) return route.continue();

    await route.fulfill({
      status: 503,
      json: {
        error: {
          code: "STORAGE_UNAVAILABLE",
          message: "Saving is unavailable. Try again.",
        },
      },
    });
  });

  await saveButton(page).click();
  await expect(
    page
      .getByRole("main")
      .getByRole("alert")
      .filter({ hasText: "Saving is unavailable" }),
  ).toBeVisible();
  await expect(calculatorInput(page, "employeeCount")).toHaveValue("12");
  await expect(results(page)).toContainText("$1,922.55");
  await expect(history(page).getByRole("listitem")).toHaveCount(0);

  await saveButton(page).click();
  await expect(page.getByText(/scenario saved/i)).toBeVisible();
  await expect(history(page).getByRole("listitem")).toHaveCount(1);
  expect(requestIds).toHaveLength(2);
  expect(requestIds[1]).toBe(requestIds[0]);
});

test("AC-28: history retry restores saved items while preserving a new calculation", async ({
  page,
}) => {
  expect((await page.request.get("/api/scenarios")).status()).toBe(200);
  expect(
    (
      await page.request.post("/api/scenarios", {
        data: { inputs: baseline, requestId: randomUUID() },
      })
    ).status(),
  ).toBe(201);

  const release = Promise.withResolvers<void>();
  await page.route(
    "**/api/scenarios",
    async (route) => {
      await release.promise;
      await route.fulfill({
        status: 503,
        json: {
          error: {
            code: "STORAGE_UNAVAILABLE",
            message: "Scenario history is unavailable. Try again.",
          },
        },
      });
    },
    { times: 1 },
  );

  try {
    await page.goto("/");
    await fillCalculator(page, { employeeCount: "15" });
    await calculateButton(page).click();
    await expect(results(page)).toContainText("$2,334.38");
  } finally {
    release.resolve();
  }

  await expect(history(page).getByRole("alert")).toContainText(
    "Scenario history is unavailable",
  );
  await history(page).getByRole("button", { name: "Retry history" }).click();
  await expect(history(page).getByRole("listitem")).toContainText("$1,922.55");
  await expect(results(page)).toContainText("$2,334.38");
  await expect(calculatorInput(page, "employeeCount")).toHaveValue("15");
});

for (const restoreDraft of [false, true]) {
  test(`a lost save acknowledgement can be retried ${restoreDraft ? "after restoring an edited draft" : "without editing"}`, async ({
    page,
  }) => {
    await page.goto("/");
    await expect(history(page)).toContainText(/no saved scenarios/i);
    await calculateBaseline(page);

    let inserted: Scenario | undefined;
    await page.route("**/api/scenarios", async (route) => {
      if (route.request().method() !== "POST" || inserted)
        return route.continue();

      const response = await route.fetch();
      expect(response.status()).toBe(201);
      inserted = ((await response.json()) as { scenario: Scenario }).scenario;
      await route.abort();
    });

    await saveButton(page).click();
    await expect(
      page
        .getByRole("main")
        .getByRole("alert")
        .filter({ hasText: /could not be confirmed/i }),
    ).toBeVisible();
    if (restoreDraft) {
      await calculatorInput(page, "employeeCount").fill("15");
      await calculateButton(page).click();
      await expect(results(page)).toContainText("$2,334.38");
      await calculatorInput(page, "employeeCount").fill("12");
      await calculateButton(page).click();
      await expect(results(page)).toContainText("$1,922.55");
    }
    await saveButton(page).click();
    await expect(page.getByText(/scenario saved/i)).toBeVisible();
    await expect(history(page).getByRole("listitem")).toHaveCount(1);

    const response = await page.request.get("/api/scenarios");
    expect(response.status()).toBe(200);
    const payload = await response.json();
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0].id).toBe(inserted?.id);
  });
}

test("first visits in two tabs do not replace the owner of a confirmed save", async ({
  page,
  context,
  playwright,
  baseURL,
}) => {
  const second = await context.newPage();
  const detached = await playwright.request.newContext({ baseURL });
  const firstStarted = Promise.withResolvers<void>();
  const releaseFirst = Promise.withResolvers<void>();
  const releaseSecond = Promise.withResolvers<void>();
  let staleBootstrapPrepared = false;

  await page.route(
    "**/api/scenarios",
    async (route) => {
      firstStarted.resolve();
      await releaseFirst.promise;
      await route.continue();
    },
    { times: 1 },
  );
  await second.route(
    "**/api/scenarios",
    async (route) => {
      if (await route.request().headerValue("cookie")) return route.continue();

      // Finish the second cookie-less server request now, but delay its response to the browser.
      const response = await detached.get("/api/scenarios");
      expect(response.status()).toBe(200);
      staleBootstrapPrepared = true;
      await releaseSecond.promise;
      await route.fulfill({ response });
    },
    { times: 1 },
  );

  try {
    await page.goto("/");
    await firstStarted.promise;
    await second.goto("/");
    await expect
      .poll(
        async () =>
          staleBootstrapPrepared ||
          second.evaluate(
            async () =>
              ((await navigator.locks.query()).pending?.length ?? 0) > 0,
          ),
      )
      .toBe(true);

    releaseFirst.resolve();
    await expect(history(page)).toContainText(/no saved scenarios/i);
    await calculateBaseline(page);
    await saveButton(page).click();
    await expect(page.getByText(/scenario saved/i)).toBeVisible();

    releaseSecond.resolve();
    await expect(
      history(second).getByText(/loading scenario history/i),
    ).toHaveCount(0);
    await page.reload();
    await expect(history(page).getByRole("listitem")).toContainText(
      "$1,922.55",
    );
  } finally {
    releaseFirst.resolve();
    releaseSecond.resolve();
    await second.close();
    await detached.dispose();
  }
});

test("a delayed save identifies the earlier proposal after a different proposal is calculated", async ({
  page,
}) => {
  await page.goto("/");
  await expect(history(page)).toContainText(/no saved scenarios/i);
  await calculateBaseline(page);

  const committed = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await page.route("**/api/scenarios", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    committed.resolve();
    await release.promise;
    await route.fulfill({ response });
  });

  try {
    await saveButton(page).click();
    await committed.promise;
    await calculatorInput(page, "employeeCount").fill("15");
    await calculateButton(page).click();
    await expect(results(page)).toContainText("$2,334.38");
  } finally {
    release.resolve();
  }

  await expect(history(page).getByRole("listitem")).toContainText("$1,922.55");
  const notice = page.getByText(/scenario saved for the earlier proposal/i);
  await expect(notice).toContainText("$1,922.55");
  await expect(results(page)).toContainText("$2,334.38");
});

test("a malformed success does not confirm a save and leaves the same attempt retryable", async ({
  page,
}) => {
  await page.goto("/");
  await expect(history(page)).toContainText(/no saved scenarios/i);
  await calculateBaseline(page);

  const requestIds: string[] = [];
  await page.route("**/api/scenarios", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    requestIds.push(route.request().postDataJSON().requestId as string);
    if (requestIds.length > 1) return route.continue();
    await route.fulfill({ status: 200, json: {} });
  });

  await saveButton(page).click();
  await expect(
    page
      .getByRole("main")
      .getByRole("alert")
      .filter({ hasText: /could not be confirmed/i }),
  ).toBeVisible();
  await expect(page.getByText(/scenario saved/i)).toHaveCount(0);
  await saveButton(page).click();
  await expect(page.getByText(/scenario saved/i)).toBeVisible();
  await expect(history(page).getByRole("listitem")).toHaveCount(1);
  expect(requestIds).toHaveLength(2);
  expect(requestIds[1]).toBe(requestIds[0]);
});
