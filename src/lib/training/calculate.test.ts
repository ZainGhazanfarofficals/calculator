import { describe, expect, test } from "vitest";
import {
  baseline,
  baselineCalculation,
  financialCases,
  maximum,
} from "../../../tests/fixtures/training";
import { calculateTrainingBudget as calculate } from "./calculate";

describe("calculateTrainingBudget", () => {
  test("AC-01, AC-14: reconciles the baseline costs and budget", () => {
    expect(calculate(baseline)).toEqual(baselineCalculation);
  });

  test("AC-02: recalculates employee-dependent costs without changing the flat fee", () => {
    expect(calculate({ ...baseline, employeeCount: "15" })).toMatchObject({
      employeeTimeCost: "1828.13",
      materialsCost: "231.00",
      instructorCost: "275.25",
      totalExpenditure: "2334.38",
      costPerEmployee: "155.63",
      budgetRemaining: "165.62",
      budgetUtilizationPercent: "93.38",
    });
  });

  test("AC-03: returns exact amounts at the approved input maxima", () => {
    expect(calculate(maximum)).toMatchObject({
      employeeTimeCost: "10000000000000.00",
      materialsCost: "10000000000.00",
      instructorCost: "1000000.00",
      totalExpenditure: "10010001000000.00",
      costPerEmployee: "1001000100.00",
      budgetRemaining: "-10010000000000.00",
      budgetUtilizationPercent: "1001000100.00",
      budgetStatus: "over",
    });
  });

  test.each(financialCases)("$criterion: $name", ({ inputs, expected }) => {
    expect(calculate(inputs)).toMatchObject(expected);
  });

  test("returns extreme utilization as a full-width fixed-decimal string", () => {
    expect(calculate({ ...maximum, allocatedBudget: "0.01" })).toMatchObject({
      budgetUtilizationPercent: "100100010000000000.00",
    });
  });
});
