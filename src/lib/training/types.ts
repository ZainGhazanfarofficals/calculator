export type TrainingInputs = {
  employeeCount: string;
  trainingHours: string;
  employeeHourlyCost: string;
  instructorFee: string;
  materialsCostPerEmployee: string;
  allocatedBudget: string;
};

export type Calculation = {
  currency: "USD";
  employeeTimeCost: string;
  materialsCost: string;
  instructorCost: string;
  totalExpenditure: string;
  costPerEmployee: string;
  budgetRemaining: string;
  budgetUtilizationPercent: string | null;
  budgetStatus: "under" | "at" | "over";
};

export type Scenario = {
  id: string;
  savedAt: string;
  inputs: TrainingInputs;
  calculation: Calculation;
};

export type ScenarioSummary = {
  id: string;
  savedAt: string;
  employeeCount: string;
  trainingHours: string;
  totalExpenditure: string;
};
