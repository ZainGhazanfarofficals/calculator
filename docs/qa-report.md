# Employee Training Budget Calculator QA Report

**Initial verification:** December 6, 2026. T1–T8 engineering verification is complete. **Product Owner acceptance:** December 7, 2026, for stories S-1 through S-9.

## Release verification

| Check                       | Observed result                                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify`            | Passed lint, TypeScript, formatting, Vitest coverage, production build, and the local Chromium suite.                                                                           |
| Vitest                      | 60/60 tests passed. V8 measured 97.82% line coverage for the modules exercised by Vitest.                                                                                       |
| Chromium with local MongoDB | 27/27 passed against Next.js dev and 27/27 passed against `next start`.                                                                                                         |
| Live outage                 | 1/1 passed in dev and production. The isolated app used an unreachable loopback MongoDB address. Calculate remained available and local storage errors produced recoverable UI. |
| Accessibility and layout    | Axe reported zero violations in the checked result and validation states. Keyboard submit and large values at 360 px passed.                                                    |
| Clean-browser hydration     | Passed in dev and production with no React hydration warning or uncaught page exception.                                                                                        |

Runs used a copy of the workspace without project environment files. Healthy persistence tests used generated local database names. See the [implementation checkpoints](implementation-plan.md#execution-checkpoints) and [requirements traceability matrix](traceability-matrix.md) for the mapping to stories and criteria.

## Defects investigated and corrected

- The save route now checks the incoming host because Next.js normalizes IPv4 loopback URLs while browsers retain the original Origin host. Normal browser saves and rejection of mismatched origins both passed.
- The independent review exposed concurrent first-visit cookies, delayed save confirmation for an edited proposal, and malformed successful responses. All three regressions failed before the fixes and passed in dev and production after the fixes.
- The reported hydration warning named `data-locator-client-url` and a `chrome-extension://` script on the root element. A clean Chromium context did not reproduce the warning. Reload the existing session with that extension disabled for localhost to keep its saved scenarios available.

## Calculator redesign and scenario management

The new Clear and Delete tests first failed because the controls and delete endpoint were absent. After implementation, `KC_E2E_RUNTIME=production npm run verify` passed with 60 Vitest and 32 Chromium tests. The separate production-mode outage test passed. Browser checks covered the confirmation dialog with axe, keyboard focus, delayed calculation responses, session privacy, MongoDB payload deletion, and retry recovery. The layout was also inspected at 1440 px and 390 px.

## Expanded acceptance regression suite

The production-mode release check passed 85 Vitest tests and 75 Chromium Playwright tests. The dedicated API command passed 49 direct handler cases and 12 live HTTP cases. The MongoDB integration command passed 11 tests, and the separate outage suite passed both tests. Vitest measured 98.01% line coverage for the modules it instrumented.

All 33 documented criteria have mapped automated checks. The response regressions first reproduced an incomplete calculation reaching the renderer and a `200 null` delete response being treated as confirmation. The browser now validates calculation responses before rendering and requires `204` to confirm deletion. Both regressions passed after the fixes.

## Remaining boundaries

- The verified reviewer path is current Chromium on localhost. Use localhost or HTTPS for saving, which relies on secure-context browser APIs, and a browser with Web Locks for concurrent first visits in separate tabs.
- MongoDB Atlas configuration is supported through the native driver, with local MongoDB used for verification.
- The [Codex assessment transcript](../transcripts/session-01.md) is included through Product Owner acceptance.

## Clean repository audit

A fresh copy excluded local environment files, workstation settings, and generated output. `npm ci --offline` installed the lockfile from the npm cache. `npm run verify` passed lint, route type generation, TypeScript, formatting, the production build, 89 Vitest tests, and 79 Playwright checks. The same 79 Playwright checks passed in production, along with both separate outage checks. The install emits upstream warnings about ESLint peer ranges and the deprecated `tsconfck` dependency. The existing lockfile was retained and lint passed with the installed versions.

The [defect log](defect-log.md) records the confirmed issues and their fixes. The [submission checklist](release-checklist.md) tracks Product Owner acceptance and the original chat exports.

## Submission cleanup verification

On December 7, 2026, a fresh install from the cleaned lockfile passed lint, TypeScript, formatting, and the production build. The final run passed 89 Vitest tests, 79 production-mode Playwright checks, and both MongoDB outage checks. The documentation links resolved, and the application and test directories contained no empty scaffolding folders.
