import Decimal from "decimal.js";
import type { Calculation, TrainingInputs } from "./types";

const FinancialDecimal = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP,
});

export function calculateTrainingBudget(inputs: TrainingInputs): Calculation {
  const count = new FinancialDecimal(inputs.employeeCount);
  const employeeTime = count
    .times(inputs.trainingHours)
    .times(inputs.employeeHourlyCost);
  const materials = count.times(inputs.materialsCostPerEmployee);
  const instructor = new FinancialDecimal(inputs.instructorFee);
  const budget = new FinancialDecimal(inputs.allocatedBudget);

  const publishedTotal = employeeTime
    .plus(materials)
    .plus(instructor)
    .toDecimalPlaces(2);
  const remaining = budget.minus(publishedTotal);

  return {
    currency: "USD",
    employeeTimeCost: employeeTime.toFixed(2),
    materialsCost: materials.toFixed(2),
    instructorCost: instructor.toFixed(2),
    totalExpenditure: publishedTotal.toFixed(2),
    costPerEmployee: publishedTotal.dividedBy(count).toFixed(2),
    budgetRemaining: remaining.toFixed(2),
    budgetUtilizationPercent: budget.isZero()
      ? null
      : publishedTotal.times(100).dividedBy(budget).toFixed(2),
    budgetStatus: remaining.isZero()
      ? "at"
      : remaining.isPositive()
        ? "under"
        : "over",
  };
}
