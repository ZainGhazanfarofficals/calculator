# Employee Training Budget Calculator Implementation Plan

> **For agentic workers:** Use Superpowers `executing-plans` and `test-driven-development`. Record each RED, GREEN, and refactor checkpoint. Pause for approval at each verified RED before implementing production behavior.

**Goal:** Deliver a locally runnable, exact USD training budget calculator with optional anonymous scenario persistence.

**Architecture:** Thin Route Handlers connect a single App Router page to a pure calculation module and a separate server-only repository. See [architecture and database design](architecture.md) and the [API contract](api-contract.md).

**Tech stack:** Next.js 16.5, TypeScript, Tailwind, shadcn/ui, Zod, Decimal.js, native MongoDB driver, Vitest, Playwright, and axe.

**Spec:** [assessment](assignment.md), [product scope](product-scope.md), [stories](user-stories.md), [test strategy](test-strategy.md), and [traceability](traceability-matrix.md).

## Global constraints

- Deliver the working calculator first and reuse installed dependencies. Budget about 3½ hours of implementation and verification, excluding approval wait time and prerequisite downloads.
- Use inclusive limits of 1–10,000 employees, 0.01–1,000 hours, and USD 0–1,000,000 for the four financial inputs. Hours and money accept at most two decimal places.
- Calculate explicitly. Show outdated status on edits and disable save until the current inputs calculate. Derive comparisons from the half-up cent-rounded total and display `N/A` utilization for zero budget.
- Use the originating anonymous browser session, capped at 24 hours, and a latest-20 history. The same save attempt is idempotent. Calculation remains available without MongoDB.
- Keep tests on local, isolated databases. Respect the repository's approval rules for commits, pushes, merges, and deployment. Mark stories implemented only after verification and Product Owner acceptance.

## Review focus

- T2 enforces the body cap even without `Content-Length`.
- T3 guards against a calculation response arriving after a new edit.
- T4 rejects tampered cookies and cookies at the expiry boundary.
- T5 and T7 protect concurrent retries and retries after lost acknowledgements.
- T8 tests the actual unavailable-storage path while calculation remains live.

## Execution checkpoints

| Task                     | RED verified | GREEN verified | Refactor and regression |
| ------------------------ | ------------ | -------------- | ----------------------- |
| T1 — Exact calculation   | [x]          | [x]            | [x]                     |
| T2 — Calculation API     | [x]          | [x]            | [x]                     |
| T3 — Browser calculator  | [x]          | [x]            | [x]                     |
| T4 — Anonymous session   | [x]          | [x]            | [x]                     |
| T5 — Durable save        | [x]          | [x]            | [x]                     |
| T6 — Private history     | [x]          | [x]            | [x]                     |
| T7 — Save and reopen UI  | [x]          | [x]            | [x]                     |
| T8 — Outage and delivery | [x]          | [x]            | [x]                     |

For each task, run the listed tests before creating production behavior and record the observed failure. After approval, implement the shortest correct change, rerun the same tests, refactor only after GREEN, and rerun relevant regressions. Record the evidence here.

**T1 RED evidence:** `npm test -- src/lib/training/calculate.test.ts` collected 11 tests and exited 1. All 11 failed at the assertion that the approved `calculateTrainingBudget` export must be a function.

**T1 GREEN and regression evidence:** The targeted suite passed 11/11 after implementing the pure domain function. The full `npm test` suite passed 11/11 after switching the tests to a direct import. TypeScript, targeted ESLint, and Prettier checks passed.

**T2 RED evidence:** `npm test -- src/app/api/calculate/route.test.ts` collected 42 tests and exited 1. Every failure is the assertion that the missing calculation Route Handler must export `POST`.

**T2 GREEN and regression evidence:** The targeted suite passed 42/42 after implementing server-side validation, streamed body limits, and the calculation Route Handler. The full `npm test` suite passed 53/53 after switching the API tests to a direct import. TypeScript, targeted ESLint, and Prettier checks passed.

**T3 RED evidence:** `npm run test:e2e -- tests/e2e/calculator.spec.ts` ran 5 Chromium tests against a locally started Next.js server in a temporary copy that excluded project environment files. All 5 failed because the starter page had no `Calculate` button.

**T3 GREEN and regression evidence:** All 5 Chromium tests passed with MongoDB unreachable. The full Vitest suite passed 53/53. TypeScript, targeted ESLint, and formatting passed. No further refactor was needed at this checkpoint.

**T4 RED evidence:** `npm test -- src/lib/server/training-session.test.ts` collected 7 tests, all failing at the missing issuance function. `npm run test:e2e -- tests/e2e/session.spec.ts` ran 2 HTTP checks against the sanitized Next.js instance, both returning `404` for the missing scenarios Route Handler.

**T4 GREEN and regression evidence:** All 7 session unit tests and both cookie HTTP checks passed. The combined Playwright session and calculator run passed 7/7 with MongoDB unreachable. Full Vitest passed 60/60 after refactoring the tests to use direct imports. TypeScript, targeted ESLint, and formatting passed.

**T5 RED evidence:** The 7 save tests ran against the healthy loopback MongoDB service in an isolated test database. The existing no-write calculation behavior passed; the other 6 tests received `405` because the scenarios POST handler was absent.

**T5 GREEN and regression evidence:** All 7 save tests passed against local MongoDB, including direct record inspection, rejected writes, duplicate concurrency, and conflicting replays. After replacing the installed driver's ineffective `timeoutMS` option with supported connection, socket, pool, and server-operation limits, all 14 Playwright checks and all 60 Vitest tests passed. TypeScript, targeted ESLint, and formatting passed.

**T6 RED evidence:** `npm run test:e2e -- tests/e2e/scenario-history.spec.ts` collected 3 tests against local MongoDB. All saves succeeded. The tests failed because history returned an empty list after 21 saves, the owner could not retrieve an existing snapshot, and the missing detail route did not return the shared private JSON `404` response.

**T6 GREEN and regression evidence:** All 3 history checks and all 12 combined history, save, and session Playwright checks passed. The full Vitest suite passed 60/60. Shared private response and session helpers serve list, save, and detail.

**T7 RED evidence:** All 4 `scenario-ui.spec.ts` tests reached the calculator and failed because it lacked Save Scenario and Scenario history controls.

**T7 GREEN and regression evidence:** All 4 browser save, reopen, and recovery tests passed, with 21/21 combined Playwright checks and 60/60 Vitest tests. A failing browser regression exposed that Next.js normalizes loopback URLs to `localhost`, while the browser preserves the original host in `Origin`. The save guard now uses the incoming host and the request's protocol. The cross-origin rejection still passes.

**T8 verification and review evidence:** The initial live outage, keyboard, axe, and narrow-screen checks passed on existing behavior. The independent review found three issues around concurrent session bootstrap and save acknowledgements. All three browser regressions reached RED and then GREEN after one fix pass. `npm run verify` passed, with 60/60 Vitest checks and 27/27 Chromium checks. All 27 Chromium checks also passed against production, plus the separate live outage check. The clean-browser hydration regression passed in both modes. See the [QA report](qa-report.md).

---

### Task 1: Exact calculation

**Stories and criteria:** S-1, S-3, S-4 · AC-01–03, AC-11–18.

**Files:** `src/lib/training/types.ts`, `src/lib/training/calculate.ts`, `src/lib/training/calculate.test.ts`, and `vitest.config.mts`.

**Interfaces:** Produce `calculateTrainingBudget(inputs: TrainingInputs): Calculation`, with the field names and canonical values in the API contract.

- [x] Write independent golden fixtures for the baseline (`1922.55` total, `160.21` average, `577.45` remaining, `76.90` utilization), 15 employees (`2334.38` total), maxima (`10010001000000.00` total), below-half-cent and exact-half-cent input, and derived average. Cover exact budget, one cent over, both zero-budget cases, and full-width decimal strings for extreme utilization.
- [x] Run `npm test -- src/lib/training/calculate.test.ts`. RED confirmed because the planned calculation function does not exist. Stop for approval.
- [x] Implement the pure domain function and its types with Decimal.js at 40 significant digits.
- [x] Verify all 11 fixtures with the targeted command and `npm test` after refactoring.

### Task 2: Validate and serve calculations

**Stories and criteria:** S-1, S-2 · AC-01, AC-04–10.

**Files:** `src/lib/training/validation.ts`, `src/lib/training/http.ts`, `src/app/api/calculate/route.ts`, and `src/app/api/calculate/route.test.ts`.

**Interfaces:** Consume T1's function. Produce shared validation, bounded JSON reading, and the `POST /api/calculate` contract.

- [x] Test a missing value in each field, nonnumeric hourly cost, fractional count, out-of-range count or duration, and negative, oversized, or over-precise monetary inputs. Check `400`, `413`, `415`, and `422`, including a body exceeding the limit without a length header. Correct count to 12 and assert `200` with `1922.55`.
- [x] Run `npm test -- src/app/api/calculate/route.test.ts`. RED confirmed on the missing handler. Stop for approval.
- [x] Implement the handler and shared validator. Verify 42/42 API tests and 53/53 total tests after refactoring.

### Task 3: Working browser calculator

**Stories and criteria:** S-1–S-4 · AC-01–18.

**Files:** `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/training-calculator.tsx`, `playwright.config.ts`, and `tests/e2e/calculator.spec.ts`.

**Interfaces:** Consume `POST /api/calculate` and the shared response contracts. Produce the calculator form and results.

- [x] Test baseline results, edited count and outdated status, recalculation to `$2,334.38`, invalid `1.5` employees, retained input, recovery, zero-budget utilization, and a delayed response that cannot be presented as current.
- [x] Run `npm run test:e2e -- tests/e2e/calculator.spec.ts`. RED confirmed on the missing form. Stop for approval.
- [x] Implement the explicit form and results with existing primitives. Use system fonts and remove the build-time font fetch. Verify 5/5 browser tests with MongoDB unreachable and 53/53 Vitest regressions.

### Task 4: Establish an anonymous session

**Stories and criteria:** S-6 · prerequisites for AC-24–25.

**Files:** `src/lib/server/training-session.ts`, `src/lib/server/training-session.test.ts`, `src/app/api/scenarios/route.ts`, and `tests/e2e/session.spec.ts`.

**Interfaces:** Produce signed session issuance, verification, and `GET /api/scenarios` bootstrap for a missing or invalid session. Pass verified `sessionHash` and expiry to later tasks.

- [x] Use a fixed clock and signing key to test distinct IDs, signature verification, tamper rejection, and expiry equality. Assert initial empty history and replacement of invalid cookies with the required attributes while MongoDB is off.
- [x] Run `npm test -- src/lib/server/training-session.test.ts` and `npm run test:e2e -- tests/e2e/session.spec.ts`. RED confirmed on missing session behavior. Stop for approval.
- [x] Implement issuance and validation. Verify the 7 unit checks, 2 cookie HTTP checks, and browser and unit regressions. T6 completes history for valid sessions.

### Task 5: Save a durable, retry-safe snapshot

**Stories and criteria:** S-5 · AC-19–21.

**Files:** `src/lib/server/training-mongo.ts`, `src/lib/server/training-scenarios.ts`, `src/app/api/scenarios/route.ts`, and `tests/e2e/scenario-save.spec.ts`.

**Interfaces:** Consume validation, calculation, and verified session from T1–T4. Produce `POST /api/scenarios` and the single-collection scenario repository.

- [x] Assert calculation and edits write no records. Save the baseline and inspect the isolated test DB for one canonical snapshot with `1922.55` total. Reject a fractional count and a client total. Submit the same key concurrently and assert one ID and one row. Change its inputs and expect `409`.
- [x] Confirm the existing local MongoDB service is healthy and run `npm run test:e2e -- tests/e2e/scenario-save.spec.ts`. Verify RED on the missing save behavior before proceeding with Product Owner approval.
- [x] Implement lazy connection, indexes, and owner-scoped insert-only upsert. Verify one row per successful key and zero for invalid requests. Re-run 14 Playwright checks and 60 Vitest tests after the timeout adjustment.

### Task 6: Retrieve recent, owned snapshots

**Stories and criteria:** S-6 · AC-22–25.

**Files:** `src/lib/server/training-scenarios.ts`, `src/app/api/scenarios/route.ts`, `src/app/api/scenarios/[id]/route.ts`, and `tests/e2e/scenario-history.spec.ts`.

**Interfaces:** Consume verified owner context and repository. Produce GET list and detail, with public scenario DTOs and no-store headers.

- [x] Seed 21 timestamped scenarios for A and none for B. Assert descending saves 21–2 only, retrieval of original inputs and results for A, and indistinguishable `404` for no cookie, B's cookie, invalid IDs, and IDs outside A's window.
- [x] Run `npm run test:e2e -- tests/e2e/scenario-history.spec.ts`. Verify RED on missing owned history and detail. Stop for approval.
- [x] Implement the bounded, owner- and expiry-scoped query and detail eligibility. Verify exactly 20 summaries and no cross-session data, with 12/12 Playwright and 60/60 Vitest tests passing.

### Task 7: Connect saving and history in the browser

**Stories and criteria:** S-5–S-7 · AC-19–20, AC-22–23, AC-27–28.

**Files:** `src/components/training-calculator.tsx`, `src/components/scenario-history.tsx`, and `tests/e2e/scenario-ui.spec.ts`.

**Interfaces:** Consume the storage APIs from T4–T6. Produce deliberate save, reopen, and independent retry state.

- [x] Save the baseline, calculate an unsaved 15-person variant, reload, and reopen the original 12-person snapshot. Fail a save and history load once, then retry against MongoDB. Simulate a response lost after a write and verify retry keeps one row. Check inputs and results survive failures.
- [x] Run `npm run test:e2e -- tests/e2e/scenario-ui.spec.ts`. Confirm RED on missing save and history interactions before implementation.
- [x] Implement independent UI states and the retained save key. Verify confirmed persistence, reopening, failures with preserved inputs, and both retry paths. Run the full healthy browser regression suite.

### Task 8: Prove outage recovery and verify local delivery

**Stories and criteria:** S-1, S-2, S-7 · AC-01, AC-06, AC-26–28.

**Files:** `playwright.config.ts`, `tests/e2e/outage.spec.ts`, `tests/e2e/calculator.spec.ts`, `README.md`, and `.prettierignore`.

**Interfaces:** Exercise the deployed Next.js interface with an unreachable loopback MongoDB target and complete local reviewer instructions.

- [x] Add live outage tests for correct calculation, `503` storage, and preserved inputs and results. Add axe checks for normal and validation states, and keyboard submit coverage.
- [x] Run outage mode and the calculator browser suite. Record first-run success for the release checks and actual failures for the independent review regressions.
- [x] Fix the review findings with failing browser tests first. Document local setup, a locally generated signing key, verification, AI tools and models, and manual code changes. Preserve supplied and generated materials during formatting.
- [x] Run `npm run verify` and the production and outage Playwright suites. Record the verified results and hand off for final Product Owner acceptance.
