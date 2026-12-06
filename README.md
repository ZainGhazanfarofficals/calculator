# Employee Training Budget Calculator

Estimate how much one employee training session will cost. Training managers can compare proposed spending with an allocated budget, and finance reviewers can inspect the labor, materials, and instructor costs behind the total.

This calculator addresses a planning problem shared by both roles. The instructor fee is only one part of training expenditure, so a spending decision also needs the cost of employee time and per-person materials.

## Live demo

The deployed version is available at [https://calculator-7erdoyg8e-zainghazanfar169205gmailcoms-projects.vercel.app/](https://calculator-7erdoyg8e-zainghazanfar169205gmailcoms-projects.vercel.app/).

## Run locally

Use Node.js 24.11.0 (the version in `.nvmrc`) and npm. Docker with Compose is required for local scenario storage. The calculator itself works without MongoDB. Use a current Chrome or another compatible browser.

```sh
npm ci
docker compose up -d mongodb
export TRAINING_SESSION_SECRET="$(node -p 'require("node:crypto").randomBytes(32).toString("hex")')"
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The signing secret is generated locally and used only on the server. Reuse the same value if restarting the app while keeping access to existing anonymous sessions. Keep it out of source control.

By default, storage uses the local Compose database at `mongodb://127.0.0.1:27017` and the `training_budget` database. To use another MongoDB deployment, set server-side `MONGODB_URI` and `MONGODB_DB`. No cloud service, account, or external API key is needed for local review.

Use localhost or HTTPS in Chromium for saving. Concurrent first visits in different tabs use the browser's Web Locks API to keep one anonymous session.

## Try a proposal

Enter 12 employees, 2.50 hours, a USD 48.75 hourly cost, a USD 275.25 instructor fee, USD 15.40 in materials per employee, and a USD 2,500.00 budget. Choose **Calculate**. The total should be USD 1,922.55, the cost per employee USD 160.21, and the remaining budget USD 577.45.

Select **Save Scenario** to keep that calculation. Reopen it from **Scenario history** after reloading. Changes to the proposal require recalculation before saving. Up to 20 recent scenarios are available to the same browser session for up to 24 hours. Calculation stays available when storage is unreachable.

Select **Clear** to start a fresh proposal while keeping saved history. To remove a saved scenario, select **Delete** beside it in history and confirm.

Select **Refresh history** to see changes made in another tab without leaving the current proposal.

## Run tests

With local Compose MongoDB running:

```sh
npx playwright install chromium
npm test
npm run test:unit
npm run test:api
npm run test:integration
npm run test:e2e
npm run verify
KC_E2E_MODE=outage npm run test:e2e -- tests/e2e/outage.spec.ts
```

`npm test` runs all Vitest cases, including the calculation handler tests. The API and MongoDB integration commands select individual layers. `npm run test:e2e` runs the full healthy Playwright suite, including browser, live HTTP, and persistence checks.

After a Playwright run, use `npm run test:e2e:report` to open the latest HTML report.

`npm run verify` checks lint, TypeScript, formatting, Vitest coverage, the production build, and the healthy Chromium suite. Playwright starts its own localhost server with a generated database name. The outage run points only that server at an unreachable local MongoDB address. If a development server is already running from this checkout, use `KC_E2E_RUNTIME=production npm run verify` to test the production build without stopping it.

If Chrome reports a hydration warning with an unexpected `data-locator-client-url` attribute pointing to `chrome-extension://`, retry in a browser profile with extensions disabled. At `chrome://extensions`, look for the ID shown in the warning and disable that extension on localhost.

## Product and implementation notes

- [App roles](docs/app-roles.md), [jobs to be done](docs/jobs-to-be-done.md), and [user stories](docs/user-stories.md) describe the intended users and acceptance criteria.
- [Architecture](docs/architecture.md), [API contract](docs/api-contract.md), and [test strategy](docs/test-strategy.md) describe the technical boundaries and verification.
- The [QA report](docs/qa-report.md), [defect log](docs/defect-log.md), and [traceability matrix](docs/traceability-matrix.md) record the checks and their results.
- The calculation models one USD session. Every employee has the same hourly cost and materials rate, and the instructor fee is fixed. Expenditure is rounded half-up to cents before budget metrics are derived. A zero allocation has no utilization percentage.
- OpenAI Codex Desktop with GPT-6.2 Sol and Superpowers was used to plan and implement the assessment. The existing Next.js and shadcn/ui scaffold was present at intake. No manual feature-code changes were reported during this implementation.
- The [submission checklist](docs/release-checklist.md) tracks packaging and acceptance against the [assignment](docs/assignment.md). The [Codex chat transcript](transcripts/session-01.md) is included in the submission files.
