import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { testSessionSecret } from "./tests/fixtures/session";

const baseURL = "http://127.0.0.1:3177";
const outage = process.env.KC_E2E_MODE === "outage";
const server = process.env.KC_E2E_RUNTIME === "production" ? "start" : "dev";
const mongoUri = outage ? "mongodb://127.0.0.1:1" : "mongodb://127.0.0.1:27017";
const inheritedDatabase = process.env.KC_E2E_DATABASE;
const mongoDatabase =
  inheritedDatabase &&
  /^training_budget_e2e_[a-f0-9]{32}$/.test(inheritedDatabase)
    ? inheritedDatabase
    : `training_budget_e2e_${randomUUID().replaceAll("-", "")}`;
// Playwright workers reload the config, so they need the same per-run database as the server.
process.env.KC_E2E_DATABASE = mongoDatabase;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: outage ? "**/outage.spec.ts" : "**/*.spec.ts",
  testIgnore: outage ? [] : "**/outage.spec.ts",
  metadata: { mongoUri, mongoDatabase },
  reporter: [["list"], ["html", { open: "never" }]],
  workers: 1,
  expect: { timeout: 3000 },
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run ${server} -- --hostname 127.0.0.1 --port 3177`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      NEXT_TELEMETRY_DISABLED: "1",
      MONGODB_URI: mongoUri,
      MONGODB_DB: mongoDatabase,
      TRAINING_SESSION_SECRET: testSessionSecret,
    },
  },
});
