import { z } from "zod";
import { calculateTrainingBudget } from "../../../lib/training/calculate";
import {
  apiError,
  readJsonBody,
  validationError,
} from "../../../lib/training/http";
import { trainingInputsSchema } from "../../../lib/training/validation";

const requestSchema = z.strictObject({ inputs: trainingInputsSchema });

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = requestSchema.safeParse(body.value);
    if (!parsed.success) return validationError(parsed.error.issues);

    return Response.json(
      { calculation: calculateTrainingBudget(parsed.data.inputs) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return apiError(
      500,
      "CALCULATION_FAILED",
      "The calculation could not be completed. Try again.",
    );
  }
}
