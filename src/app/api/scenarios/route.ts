import { z } from "zod";
import {
  hasMatchingScenarioOrigin,
  privateScenarioResponse,
  readScenarioSession,
  scenarioError,
  scenarioJson,
  sessionSecret,
} from "../../../lib/server/training-scenario-http";
import {
  listTrainingScenarios,
  saveTrainingScenario,
} from "../../../lib/server/training-scenarios";
import {
  issueTrainingSession,
  trainingSessionCookie,
} from "../../../lib/server/training-session";
import { calculateTrainingBudget } from "../../../lib/training/calculate";
import { readJsonBody, validationError } from "../../../lib/training/http";
import { trainingInputsSchema } from "../../../lib/training/validation";

const saveRequestSchema = z.strictObject({
  inputs: trainingInputsSchema,
  requestId: z.uuidv4(),
});

export async function GET(request: Request): Promise<Response> {
  const secret = sessionSecret();
  if (!secret) {
    return scenarioError(
      503,
      "STORAGE_UNAVAILABLE",
      "Scenario history is unavailable. Try again.",
    );
  }

  const now = new Date();
  const session = await readScenarioSession(secret, now);

  if (!session) {
    const response = scenarioJson({ items: [] });
    response.cookies.set(
      trainingSessionCookie,
      issueTrainingSession(secret, now).token,
      {
        httpOnly: true,
        sameSite: "lax",
        secure: new URL(request.url).protocol === "https:",
        path: "/api/scenarios",
      },
    );
    return response;
  }

  try {
    return scenarioJson({ items: await listTrainingScenarios(session, now) });
  } catch {
    return scenarioError(
      503,
      "STORAGE_UNAVAILABLE",
      "Scenario history is unavailable. Try again.",
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!hasMatchingScenarioOrigin(request)) {
    return scenarioError(
      403,
      "INVALID_ORIGIN",
      "Save scenarios from the calculator page.",
    );
  }

  try {
    const body = await readJsonBody(request);
    if (!body.ok) return privateScenarioResponse(body.response);

    const parsed = saveRequestSchema.safeParse(body.value);
    if (!parsed.success)
      return privateScenarioResponse(validationError(parsed.error.issues));

    const secret = sessionSecret();
    if (!secret)
      return scenarioError(
        503,
        "STORAGE_UNAVAILABLE",
        "Saving is unavailable. Try again.",
      );

    const now = new Date();
    const session = await readScenarioSession(secret, now);
    if (!session) {
      return scenarioError(
        409,
        "SESSION_REQUIRED",
        "Start a new scenario session before saving.",
      );
    }

    const { requestId, inputs } = parsed.data;
    const calculation = calculateTrainingBudget(inputs);
    let saved;
    try {
      saved = await saveTrainingScenario(
        session,
        requestId,
        inputs,
        calculation,
        now,
      );
    } catch {
      return scenarioError(
        503,
        "STORAGE_UNAVAILABLE",
        "Saving is unavailable. Try again.",
      );
    }

    if (saved.outcome === "conflict") {
      return scenarioError(
        409,
        "SAVE_CONFLICT",
        "This save attempt already belongs to different inputs.",
      );
    }
    if (saved.outcome === "deleted") {
      return scenarioError(
        409,
        "SCENARIO_DELETED",
        "That scenario was deleted. Select Save Scenario to create a new one.",
      );
    }

    return scenarioJson(
      { scenario: saved.scenario },
      saved.created ? 201 : 200,
    );
  } catch {
    return scenarioError(
      500,
      "SCENARIO_SAVE_FAILED",
      "The scenario could not be saved. Try again.",
    );
  }
}
