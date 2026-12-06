import "server-only";

import { MongoServerError, ObjectId, type Collection } from "mongodb";
import type {
  Calculation,
  Scenario,
  ScenarioSummary,
  TrainingInputs,
} from "../training/types";
import { trainingDatabase } from "./training-mongo";
import type { TrainingSession } from "./training-session";

type ScenarioIdentity = TrainingSession & {
  _id: ObjectId;
  requestId: string;
  savedAt: Date;
};

type ActiveScenarioRecord = ScenarioIdentity & {
  inputs: TrainingInputs;
  calculation: Calculation;
  deletedAt?: never;
};

type ScenarioRecord =
  ActiveScenarioRecord | (ScenarioIdentity & { deletedAt: Date });

type SaveResult =
  | { outcome: "saved"; created: boolean; scenario: Scenario }
  | { outcome: "conflict" }
  | { outcome: "deleted" };

let collectionPromise: Promise<Collection<ScenarioRecord>> | undefined;

function scenarioCollection() {
  if (!collectionPromise) {
    collectionPromise = trainingDatabase()
      .then(async (database) => {
        const collection =
          database.collection<ScenarioRecord>("training_scenarios");
        await collection.createIndexes(
          [
            {
              key: { sessionHash: 1, requestId: 1 },
              name: "scenario_owner_request",
              unique: true,
            },
            {
              key: { sessionHash: 1, savedAt: -1, _id: -1 },
              name: "scenario_owner_history",
            },
            {
              key: { expiresAt: 1 },
              name: "scenario_expiry",
              expireAfterSeconds: 0,
            },
          ],
          { maxTimeMS: 2000 },
        );
        return collection;
      })
      .catch((error: unknown) => {
        collectionPromise = undefined;
        throw error;
      });
  }

  return collectionPromise;
}

function publicScenario(record: ActiveScenarioRecord): Scenario {
  return {
    id: record._id.toHexString(),
    savedAt: record.savedAt.toISOString(),
    inputs: record.inputs,
    calculation: record.calculation,
  };
}

async function recentRecords(session: TrainingSession, now: Date) {
  const collection = await scenarioCollection();
  const records = await collection
    .find(
      {
        sessionHash: session.sessionHash,
        expiresAt: { $gt: now },
        deletedAt: { $exists: false },
      },
      { maxTimeMS: 2000 },
    )
    .sort({ savedAt: -1, _id: -1 })
    .limit(20)
    .toArray();
  return records.filter(
    (record): record is ActiveScenarioRecord => !("deletedAt" in record),
  );
}

export async function listTrainingScenarios(
  session: TrainingSession,
  now: Date,
): Promise<ScenarioSummary[]> {
  const records = await recentRecords(session, now);
  return records.map((record) => ({
    id: record._id.toHexString(),
    savedAt: record.savedAt.toISOString(),
    employeeCount: record.inputs.employeeCount,
    trainingHours: record.inputs.trainingHours,
    totalExpenditure: record.calculation.totalExpenditure,
  }));
}

export async function getTrainingScenario(
  session: TrainingSession,
  id: string,
  now: Date,
): Promise<Scenario | null> {
  const records = await recentRecords(session, now);
  const record = records.find((item) => item._id.toHexString() === id);
  return record ? publicScenario(record) : null;
}

export async function deleteTrainingScenario(
  session: TrainingSession,
  id: string,
  now: Date,
): Promise<boolean> {
  const collection = await scenarioCollection();
  const scope = {
    _id: new ObjectId(id),
    sessionHash: session.sessionHash,
    expiresAt: { $gt: now },
  };
  const visible = (await recentRecords(session, now)).some((record) =>
    record._id.equals(scope._id),
  );
  if (!visible) {
    // Support a retry after the server removed the scenario but the client lost the response.
    const deleted = await collection.findOne(
      { ...scope, deletedAt: { $exists: true } },
      { projection: { _id: 1 }, maxTimeMS: 2000 },
    );
    return deleted !== null;
  }

  // Discard the proposal payload and retain its save key until the session expires.
  const updated = await collection.updateOne(
    scope,
    { $min: { deletedAt: now }, $unset: { inputs: "", calculation: "" } },
    { maxTimeMS: 2000 },
  );
  return updated.matchedCount === 1;
}

export async function saveTrainingScenario(
  session: TrainingSession,
  requestId: string,
  inputs: TrainingInputs,
  calculation: Calculation,
  savedAt: Date,
): Promise<SaveResult> {
  const collection = await scenarioCollection();
  const owner = {
    sessionHash: session.sessionHash,
    expiresAt: session.expiresAt,
  };
  const canonicalRequestId = requestId.toLowerCase();
  const scope = {
    ...owner,
    // The validated UUID can match an existing mixed-case record or deletion marker.
    requestId: { $regex: `^${canonicalRequestId}$`, $options: "i" },
  };
  const record: ActiveScenarioRecord = {
    _id: new ObjectId(),
    ...owner,
    requestId: canonicalRequestId,
    savedAt,
    inputs,
    calculation,
  };

  let stored: ScenarioRecord | null;
  let created = false;
  try {
    const result = await collection.findOneAndUpdate(
      scope,
      { $setOnInsert: record },
      {
        upsert: true,
        returnDocument: "after",
        includeResultMetadata: true,
        maxTimeMS: 2000,
      },
    );
    stored = result.value;
    created = result.lastErrorObject?.updatedExisting === false;
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000)
      throw error;
    // A concurrent add may win the unique index before this operation completes.
    stored = await collection.findOne(scope, { maxTimeMS: 2000 });
    if (!stored) throw error;
  }

  if (!stored) throw new Error("The scenario write returned no document.");
  if ("deletedAt" in stored) return { outcome: "deleted" };

  const fields = Object.keys(inputs) as (keyof TrainingInputs)[];
  if (fields.some((field) => stored.inputs[field] !== inputs[field]))
    return { outcome: "conflict" };

  return { outcome: "saved", created, scenario: publicScenario(stored) };
}
