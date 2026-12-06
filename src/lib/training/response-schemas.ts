import { z } from "zod";
import type { Calculation } from "./types";

export const fixedDecimal = z.string().regex(/^-?\d+\.\d{2}$/);

export const calculationSchema = z.object({
  currency: z.literal("USD"),
  employeeTimeCost: fixedDecimal,
  materialsCost: fixedDecimal,
  instructorCost: fixedDecimal,
  totalExpenditure: fixedDecimal,
  costPerEmployee: fixedDecimal,
  budgetRemaining: fixedDecimal,
  budgetUtilizationPercent: fixedDecimal.nullable(),
  budgetStatus: z.enum(["under", "at", "over"]),
}) satisfies z.ZodType<Calculation>;

export const calculationResponseSchema = z.object({
  calculation: calculationSchema,
});

export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string().optional(),
    message: z.string().min(1),
    fieldErrors: z.record(z.string(), z.string()).optional(),
  }),
});
