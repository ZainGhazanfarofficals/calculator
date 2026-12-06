import { test as base } from "@playwright/test";
import { MongoClient, type Collection, type Db } from "mongodb";

export const test = base.extend<
  { scenarios: Collection },
  { testDatabase: Db }
>({
  testDatabase: [
    async ({}, provide, workerInfo) => {
      const { mongoUri, mongoDatabase } = workerInfo.config.metadata;
      if (
        mongoUri !== "mongodb://127.0.0.1:27017" ||
        typeof mongoDatabase !== "string" ||
        !/^training_budget_e2e_[a-f0-9]{32}$/.test(mongoDatabase)
      ) {
        throw new Error(
          "Persistence tests require an isolated database on loopback MongoDB.",
        );
      }

      const client = new MongoClient(mongoUri, {
        serverSelectionTimeoutMS: 2500,
      });
      try {
        await client.connect();
        await provide(client.db(mongoDatabase));
      } finally {
        await client.close();
      }
    },
    { scope: "worker" },
  ],
  scenarios: async ({ testDatabase }, provide) => {
    await provide(testDatabase.collection("training_scenarios"));
  },
});
