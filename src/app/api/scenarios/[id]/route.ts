import { z } from "zod";
import {
  hasMatchingScenarioOrigin,
  privateScenarioResponse,
  readScenarioSession,
  scenarioError,
  scenarioJson,
  sessionSecret,
} from "../../../../lib/server/training-scenario-http";
import {
  deleteTrainingScenario,
  getTrainingScenario,
} from "../../../../lib/server/training-scenarios";

const scenarioId = z
  .string()
  .regex(/^[a-f\d]{24}$/i)
  .toLowerCase();

function notFound() {
  return scenarioError(404, "SCENARIO_NOT_FOUND", "Scenario not found.");
}

type ScenarioContext = { params: Promise<{ id: string }> };

async function readScenarioAccess({ params }: ScenarioContext) {
  const id = scenarioId.safeParse((await params).id);
  const secret = sessionSecret();
  if (!id.success || !secret) return null;

  const now = new Date();
  const session = await readScenarioSession(secret, now);
  return session ? { id: id.data, now, session } : null;
}

export async function GET(
  _request: Request,
  context: ScenarioContext,
): Promise<Response> {
  const access = await readScenarioAccess(context);
  if (!access) return notFound();

  try {
    const { id, now, session } = access;
    const scenario = await getTrainingScenario(session, id, now);
    return scenario ? scenarioJson({ scenario }) : notFound();
  } catch {
    return scenarioError(
      503,
      "STORAGE_UNAVAILABLE",
      "The scenario could not be opened. Try again.",
    );
  }
}

export async function DELETE(
  request: Request,
  context: ScenarioContext,
): Promise<Response> {
  if (!hasMatchingScenarioOrigin(request)) {
    return scenarioError(
      403,
      "INVALID_ORIGIN",
      "Delete scenarios from the calculator page.",
    );
  }

  const access = await readScenarioAccess(context);
  if (!access) return notFound();

  try {
    const { id, now, session } = access;
    const deleted = await deleteTrainingScenario(session, id, now);
    return deleted
      ? privateScenarioResponse(new Response(null, { status: 204 }))
      : notFound();
  } catch {
    return scenarioError(
      503,
      "STORAGE_UNAVAILABLE",
      "The scenario could not be deleted. Try again.",
    );
  }
}
