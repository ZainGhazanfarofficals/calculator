import type { Calculation, TrainingInputs } from "../../src/lib/training/types";

export const baseline: TrainingInputs = {
  employeeCount: "12",
  trainingHours: "2.50",
  employeeHourlyCost: "48.75",
  instructorFee: "275.25",
  materialsCostPerEmployee: "15.40",
  allocatedBudget: "2500.00",
};

export const baselineCalculation: Calculation = {
  currency: "USD",
  employeeTimeCost: "1462.50",
  materialsCost: "184.80",
  instructorCost: "275.25",
  totalExpenditure: "1922.55",
  costPerEmployee: "160.21",
  budgetRemaining: "577.45",
  budgetUtilizationPercent: "76.90",
  budgetStatus: "under",
};

export const maximum: TrainingInputs = {
  employeeCount: "10000",
  trainingHours: "1000.00",
  employeeHourlyCost: "1000000.00",
  instructorFee: "1000000.00",
  materialsCostPerEmployee: "1000000.00",
  allocatedBudget: "1000000.00",
};

export const minimum: TrainingInputs = {
  employeeCount: "1",
  trainingHours: "0.01",
  employeeHourlyCost: "0.00",
  instructorFee: "0.00",
  materialsCostPerEmployee: "0.00",
  allocatedBudget: "0.00",
};

type BudgetExpectation = Pick<
  Calculation,
  | "employeeTimeCost"
  | "totalExpenditure"
  | "costPerEmployee"
  | "budgetRemaining"
  | "budgetUtilizationPercent"
  | "budgetStatus"
>;

// Independently calculated values from docs/user-stories.md. Keep these as literals.
export const financialCases: {
  criterion: string;
  name: string;
  inputs: TrainingInputs;
  expected: BudgetExpectation;
}[] = [
  {
    criterion: "AC-11",
    name: "rounds a cost below half a cent down",
    inputs: { ...minimum, employeeHourlyCost: "0.49", allocatedBudget: "1.00" },
    expected: {
      employeeTimeCost: "0.00",
      totalExpenditure: "0.00",
      costPerEmployee: "0.00",
      budgetRemaining: "1.00",
      budgetUtilizationPercent: "0.00",
      budgetStatus: "under",
    },
  },
  {
    criterion: "AC-12",
    name: "rounds an exact half cent up",
    inputs: { ...minimum, employeeHourlyCost: "0.50", allocatedBudget: "1.00" },
    expected: {
      employeeTimeCost: "0.01",
      totalExpenditure: "0.01",
      costPerEmployee: "0.01",
      budgetRemaining: "0.99",
      budgetUtilizationPercent: "1.00",
      budgetStatus: "under",
    },
  },
  {
    criterion: "AC-13",
    name: "derives average and utilization from the published total",
    inputs: {
      ...minimum,
      employeeCount: "2",
      employeeHourlyCost: "0.49",
      allocatedBudget: "0.03",
    },
    expected: {
      employeeTimeCost: "0.01",
      totalExpenditure: "0.01",
      costPerEmployee: "0.01",
      budgetRemaining: "0.02",
      budgetUtilizationPercent: "33.33",
      budgetStatus: "under",
    },
  },
  {
    criterion: "AC-15",
    name: "compares the published total at budget",
    inputs: {
      ...minimum,
      employeeHourlyCost: "0.49",
      instructorFee: "100.00",
      allocatedBudget: "100.00",
    },
    expected: {
      employeeTimeCost: "0.00",
      totalExpenditure: "100.00",
      costPerEmployee: "100.00",
      budgetRemaining: "0.00",
      budgetUtilizationPercent: "100.00",
      budgetStatus: "at",
    },
  },
  {
    criterion: "AC-16",
    name: "reports a one-cent shortfall",
    inputs: {
      ...minimum,
      employeeHourlyCost: "0.50",
      instructorFee: "100.00",
      allocatedBudget: "100.00",
    },
    expected: {
      employeeTimeCost: "0.01",
      totalExpenditure: "100.01",
      costPerEmployee: "100.01",
      budgetRemaining: "-0.01",
      budgetUtilizationPercent: "100.01",
      budgetStatus: "over",
    },
  },
  {
    criterion: "AC-17",
    name: "reports zero spend at a zero budget",
    inputs: minimum,
    expected: {
      employeeTimeCost: "0.00",
      totalExpenditure: "0.00",
      costPerEmployee: "0.00",
      budgetRemaining: "0.00",
      budgetUtilizationPercent: null,
      budgetStatus: "at",
    },
  },
  {
    criterion: "AC-18",
    name: "reports positive spend against a zero budget",
    inputs: { ...minimum, employeeHourlyCost: "0.50" },
    expected: {
      employeeTimeCost: "0.01",
      totalExpenditure: "0.01",
      costPerEmployee: "0.01",
      budgetRemaining: "-0.01",
      budgetUtilizationPercent: null,
      budgetStatus: "over",
    },
  },
];

export const trainingFields = Object.keys(baseline) as (keyof TrainingInputs)[];
