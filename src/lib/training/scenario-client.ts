import { z } from "zod";
import {
  calculationSchema,
  errorResponseSchema,
  fixedDecimal,
} from "./response-schemas";
import type { Scenario, ScenarioSummary, TrainingInputs } from "./types";

const requestTimeoutMs = 8_000;

export type ScenarioReply<T> =
  | { ok: true; data: T }
  | { ok: false; error: { message: string; code?: string } };

const count = z.string().regex(/^\d+$/);
const identity = {
  id: z.string().regex(/^[a-f\d]{24}$/i),
  savedAt: z.iso.datetime(),
};
const inputs = z.object({
  employeeCount: count,
  trainingHours: fixedDecimal,
  employeeHourlyCost: fixedDecimal,
  instructorFee: fixedDecimal,
  materialsCostPerEmployee: fixedDecimal,
  allocatedBudget: fixedDecimal,
});
const scenarioResponse = z.object({
  scenario: z.object({ ...identity, inputs, calculation: calculationSchema }),
}) satisfies z.ZodType<{ scenario: Scenario }>;
const historyResponse = z.object({
  items: z.array(
    z.object({
      ...identity,
      employeeCount: count,
      trainingHours: fixedDecimal,
      totalExpenditure: fixedDecimal,
    }),
  ),
}) satisfies z.ZodType<{ items: ScenarioSummary[] }>;

async function requestScenario<T>(
  path: string,
  fallback: string,
  schema: z.ZodType<T>,
  options?: RequestInit,
  successStatus?: number,
): Promise<ScenarioReply<T>> {
  try {
    const signal = options?.signal ?? AbortSignal.timeout(requestTimeoutMs);
    const response = await fetch(path, { ...options, signal });
    const payload: unknown =
      response.status === 204 ? null : await response.json();
    if (
      response.ok &&
      (successStatus === undefined || response.status === successStatus)
    ) {
      const parsed = schema.safeParse(payload);
      if (parsed.success) return { ok: true, data: parsed.data };
    } else if (!response.ok) {
      const parsed = errorResponseSchema.safeParse(payload);
      if (parsed.success) return { ok: false, error: parsed.data.error };
    }
  } catch {
    // A transport failure can occur before or after the server processes a request.
  }
  return { ok: false, error: { message: fallback } };
}

export function removeScenario(id: string) {
  return requestScenario(
    `/api/scenarios/${encodeURIComponent(id)}`,
    "The scenario could not be deleted. Try again.",
    z.null(),
    { method: "DELETE" },
    204,
  );
}

export async function loadScenarioHistory(): Promise<
  ScenarioReply<{ items: ScenarioSummary[] }>
> {
  const fallback = "Scenario history is unavailable. Try again.";
  const signal = AbortSignal.timeout(requestTimeoutMs);
  const load = () =>
    requestScenario("/api/scenarios", fallback, historyResponse, { signal });

  // A cookie-less response can set the shared browser cookie. Finish one history request
  // before another tab starts so it sends the newly issued cookie rather than replacing it.
  if (!navigator.locks) return load();
  try {
    return await navigator.locks.request(
      "training-budget-history",
      { signal },
      load,
    );
  } catch {
    return { ok: false, error: { message: fallback } };
  }
}

export function loadScenario(id: string) {
  return requestScenario(
    `/api/scenarios/${encodeURIComponent(id)}`,
    "The scenario could not be opened. Try again.",
    scenarioResponse,
  );
}

export function saveScenario(inputs: TrainingInputs, requestId: string) {
  return requestScenario(
    "/api/scenarios",
    "The save could not be confirmed. Try again.",
    scenarioResponse,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inputs, requestId }),
    },
  );
}
