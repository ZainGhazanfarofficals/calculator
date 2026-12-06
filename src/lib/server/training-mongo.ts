import "server-only";

import { MongoClient, type Db } from "mongodb";

let databasePromise: Promise<Db> | undefined;

export function trainingDatabase(): Promise<Db> {
  if (!databasePromise) {
    const client = new MongoClient(
      process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017",
      {
        serverSelectionTimeoutMS: 1500,
        connectTimeoutMS: 1500,
        socketTimeoutMS: 2000,
        waitQueueTimeoutMS: 2000,
      },
    );
    const name = process.env.MONGODB_DB ?? "training_budget";

    databasePromise = client
      .connect()
      .then((connection) => connection.db(name))
      .catch((error: unknown) => {
        databasePromise = undefined;
        void client.close().catch(() => undefined);
        throw error;
      });
  }

  return databasePromise;
}
