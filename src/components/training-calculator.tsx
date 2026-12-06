"use client";

import {
  Bookmark,
  Calculator,
  ChartColumn,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatDecimal } from "../lib/training/display";
import {
  calculationResponseSchema,
  errorResponseSchema,
} from "../lib/training/response-schemas";
import { loadScenario, saveScenario } from "../lib/training/scenario-client";
import type { Calculation, TrainingInputs } from "../lib/training/types";
import { ScenarioHistory, useScenarioHistory } from "./scenario-history";
import { Alert } from "./ui/alert";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const fields = [
  {
    name: "employeeCount",
    label: "Employee count",
    mode: "numeric",
    placeholder: "12",
  },
  {
    name: "trainingHours",
    label: "Training duration (hours)",
    mode: "decimal",
    placeholder: "2.50",
  },
  {
    name: "employeeHourlyCost",
    label: "Employee hourly cost",
    mode: "decimal",
    money: true,
    placeholder: "48.75",
  },
  {
    name: "instructorFee",
    label: "Instructor fee",
    mode: "decimal",
    money: true,
    placeholder: "275.25",
  },
  {
    name: "materialsCostPerEmployee",
    label: "Materials cost per employee",
    mode: "decimal",
    money: true,
    placeholder: "15.40",
  },
  {
    name: "allocatedBudget",
    label: "Allocated budget",
    mode: "decimal",
    money: true,
    placeholder: "2500.00",
  },
] as const;

type CalculationError = {
  message: string;
  fieldErrors?: Partial<Record<keyof TrainingInputs, string>>;
};

type CalculationResponse =
  { calculation: Calculation } | { error: CalculationError };

type CalculatorState = {
  inputs: TrainingInputs;
  result: { inputs: TrainingInputs; calculation: Calculation } | null;
  error: CalculationError | null;
  calculating: boolean;
};

type SaveAttempt = { inputs: TrainingInputs; requestId: string };
type SaveState = {
  pending: boolean;
  retry?: SaveAttempt;
  error?: string;
  saved?: { inputs: TrainingInputs; totalExpenditure: string };
};

const emptyInputs: TrainingInputs = {
  employeeCount: "",
  trainingHours: "",
  employeeHourlyCost: "",
  instructorFee: "",
  materialsCostPerEmployee: "",
  allocatedBudget: "",
};

const statusLabels = {
  under: "Under budget",
  at: "At budget",
  over: "Over budget",
} as const;

const budgetStyles = {
  under: { badge: "bg-[#d9ede1] text-[#205740]", bar: "bg-[#28836b]" },
  at: { badge: "bg-[#d8e9ee] text-[#245467]", bar: "bg-[#327588]" },
  over: { badge: "bg-[#f6dfde] text-[#8d2a32]", bar: "bg-[#ad3d44]" },
};

function CalculationResults({
  calculation,
  outdated,
}: {
  calculation: Calculation;
  outdated: boolean;
}) {
  const rows = [
    ["Employee time", formatDecimal(calculation.employeeTimeCost, "$")],
    ["Materials", formatDecimal(calculation.materialsCost, "$")],
    ["Instructor fee", formatDecimal(calculation.instructorCost, "$")],
    [
      "Average cost per employee",
      formatDecimal(calculation.costPerEmployee, "$"),
    ],
    ["Budget remaining", formatDecimal(calculation.budgetRemaining, "$")],
    [
      "Budget utilization",
      calculation.budgetUtilizationPercent === null
        ? "N/A"
        : formatDecimal(calculation.budgetUtilizationPercent, "", "%"),
    ],
  ];
  const status = calculation.budgetStatus;
  const utilization = calculation.budgetUtilizationPercent;

  return (
    <section aria-labelledby="calculation-results" className="h-full">
      <Card className="calculator-panel h-full">
        <CardHeader>
          <ResultsHeading />
          {outdated && (
            <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Outdated result. Calculate again to apply your changes.
            </p>
          )}
        </CardHeader>
        <CardContent>
          <div className="mb-4 rounded-xl border border-[#d3e6df] bg-[#eaf4ef] px-4 py-4 sm:px-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-[#365951]">Total expenditure</p>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${budgetStyles[status].badge}`}
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-current"
                />
                {statusLabels[status]}
              </span>
            </div>
            <p className="text-[clamp(1.75rem,4vw,2.75rem)] leading-tight font-semibold tracking-[-0.045em] tabular-nums [overflow-wrap:anywhere]">
              {formatDecimal(calculation.totalExpenditure, "$")}
            </p>
          </div>
          <dl className="divide-y divide-border">
            {rows.map(([label, value]) => (
              <div
                key={label}
                className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0"
              >
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="ml-auto max-w-full text-right font-semibold tabular-nums [overflow-wrap:anywhere]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {utilization !== null && (
            <div
              aria-hidden="true"
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
            >
              <div
                className={`h-full rounded-full ${budgetStyles[status].bar}`}
                style={{ width: `min(${utilization}%, 100%)` }}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function ResultsHeading() {
  return (
    <h2
      id="calculation-results"
      tabIndex={-1}
      className="flex items-center gap-2.5 text-xl font-semibold tracking-tight"
    >
      <ChartColumn aria-hidden="true" className="size-5 text-primary" />
      Calculation results
    </h2>
  );
}

function sameInputs(left: TrainingInputs, right: TrainingInputs) {
  return fields.every(({ name }) => left[name] === right[name]);
}

async function requestCalculation(
  inputs: TrainingInputs,
): Promise<CalculationResponse> {
  try {
    const response = await fetch("/api/calculate", {
      method: "POST",
      signal: AbortSignal.timeout(8_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inputs }),
    });
    const payload: unknown = await response.json();
    const parsed = response.ok
      ? calculationResponseSchema.safeParse(payload)
      : errorResponseSchema.safeParse(payload);
    if (parsed.success) return parsed.data;
  } catch {
    // Network errors and unreadable responses share the same recovery action.
  }

  return { error: { message: "Calculation is unavailable. Try again." } };
}

export function TrainingCalculator() {
  const [state, setState] = useState<CalculatorState>({
    inputs: emptyInputs,
    result: null,
    error: null,
    calculating: false,
  });
  const [save, setSave] = useState<SaveState>({ pending: false });
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const draftGeneration = useRef(0);
  const firstField = useRef<HTMLInputElement>(null);
  const openedInputs = useRef<TrainingInputs | null>(null);
  const { history, refreshHistory, forgetScenario } = useScenarioHistory();
  const canSave =
    state.result?.inputs === state.inputs &&
    !state.calculating &&
    !save.pending &&
    !history.loading &&
    opening === null;
  const canClear =
    state.calculating ||
    opening !== null ||
    state.result !== null ||
    state.error !== null ||
    Object.values(state.inputs).some(Boolean);
  const saveError =
    save.error && save.retry && !sameInputs(save.retry.inputs, state.inputs)
      ? "The save for an earlier proposal could not be confirmed. Restore its inputs to retry."
      : save.error;

  useEffect(() => {
    if (openedInputs.current && state.result?.inputs === openedInputs.current) {
      openedInputs.current = null;
      document.getElementById("calculation-results")?.focus();
    }
  }, [state.result]);

  function clearProposal() {
    draftGeneration.current++;
    openedInputs.current = null;
    setState({
      inputs: emptyInputs,
      result: null,
      error: null,
      calculating: false,
    });
    setOpening(null);
    setOpenError(null);
    setSave((current) => ({ pending: current.pending }));
    firstField.current?.focus();
  }

  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.calculating) return;

    const submittedInputs = state.inputs;
    const generation = draftGeneration.current;
    setState((current) => ({ ...current, calculating: true, error: null }));
    const outcome = await requestCalculation(submittedInputs);
    if (generation !== draftGeneration.current) return;

    setState((current) => {
      // Edits create a new immutable snapshot. A late response belongs to the old one.
      if (current.inputs !== submittedInputs)
        return { ...current, calculating: false };
      if ("error" in outcome)
        return { ...current, calculating: false, error: outcome.error };
      return {
        ...current,
        calculating: false,
        result: { inputs: submittedInputs, calculation: outcome.calculation },
      };
    });
  }

  async function saveCurrent() {
    if (!canSave) return;

    const attempt =
      save.retry && sameInputs(save.retry.inputs, state.inputs)
        ? save.retry
        : { inputs: state.inputs, requestId: crypto.randomUUID() };
    const generation = draftGeneration.current;
    setSave({ pending: true });
    const response = await saveScenario(attempt.inputs, attempt.requestId);

    if (generation !== draftGeneration.current) {
      setSave({ pending: false });
      if (response.ok) void refreshHistory();
      return;
    }

    if (response.ok) {
      setSave({
        pending: false,
        saved: {
          inputs: attempt.inputs,
          totalExpenditure: response.data.scenario.calculation.totalExpenditure,
        },
      });
      void refreshHistory();
      return;
    }

    if (response.error.code === "SESSION_REQUIRED") {
      const refreshed = await refreshHistory();
      if (generation !== draftGeneration.current) {
        setSave({ pending: false });
        return;
      }
      setSave({
        pending: false,
        error: refreshed.ok
          ? "A new scenario session is ready. Select Save Scenario to save again."
          : refreshed.error.message,
      });
      return;
    }

    if (response.error.code === "SCENARIO_DELETED") {
      setSave({ pending: false, error: response.error.message });
      void refreshHistory();
      return;
    }

    setSave({ pending: false, retry: attempt, error: response.error.message });
  }

  async function openScenario(id: string) {
    if (opening !== null) return;
    const inputsAtOpen = state.inputs;
    const generation = draftGeneration.current;
    setOpening(id);
    setOpenError(null);
    const response = await loadScenario(id);
    if (generation !== draftGeneration.current) return;
    setOpening(null);

    if (!response.ok) {
      setOpenError(response.error.message);
      if (response.error.code === "SCENARIO_NOT_FOUND") void refreshHistory();
      return;
    }

    const { inputs, calculation } = response.data.scenario;
    openedInputs.current = inputs;
    setState((current) =>
      current.inputs === inputsAtOpen
        ? { ...current, inputs, result: { inputs, calculation }, error: null }
        : current,
    );
    setSave((current) => (current.pending ? current : { pending: false }));
  }

  function renderField(field: (typeof fields)[number]) {
    const error = state.error?.fieldErrors?.[field.name];
    const monetary = "money" in field;
    const inHours = field.name === "trainingHours";

    return (
      <div className="min-w-0 space-y-2" key={field.name}>
        <Label className="leading-snug font-medium" htmlFor={field.name}>
          {field.label}
        </Label>
        <div className="relative">
          {monetary && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-medium text-muted-foreground"
            >
              $
            </span>
          )}
          {inHours && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-medium text-muted-foreground"
            >
              hrs
            </span>
          )}
          <Input
            ref={field.name === "employeeCount" ? firstField : undefined}
            id={field.name}
            name={field.name}
            type="text"
            inputMode={field.mode}
            autoComplete="off"
            required
            className={`h-11 rounded-md bg-card tabular-nums placeholder:opacity-90 ${monetary ? "pl-7" : ""} ${inHours ? "pr-10" : ""}`}
            placeholder={field.placeholder}
            value={state.inputs[field.name]}
            onChange={(event) => {
              const value = event.target.value;
              setState((current) => ({
                ...current,
                inputs: { ...current.inputs, [field.name]: value },
                error: null,
              }));
              setSave((current) =>
                current.pending
                  ? current
                  : { pending: false, retry: current.retry },
              );
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${field.name}-error` : undefined}
          />
        </div>
        {error && (
          <p id={`${field.name}-error`} className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.13fr)_minmax(0,1fr)] lg:gap-6">
        <Card className="calculator-panel">
          <CardHeader>
            <h2 className="flex items-center gap-2.5 text-xl font-semibold tracking-tight">
              <SlidersHorizontal
                aria-hidden="true"
                className="size-5 text-primary"
              />
              Training proposal
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={calculate} noValidate className="space-y-5">
              <fieldset className="min-w-0">
                <legend className="mb-3 text-sm font-semibold text-muted-foreground">
                  Training details
                </legend>
                <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  {fields.slice(0, 2).map(renderField)}
                </div>
              </fieldset>
              <fieldset className="min-w-0">
                <legend className="mb-3 flex w-full items-center gap-2 border-t pt-4 text-sm font-semibold text-muted-foreground">
                  Costs and budget{" "}
                  <span className="ml-auto rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium">
                    USD
                  </span>
                </legend>
                <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                  {fields.slice(2).map(renderField)}
                </div>
              </fieldset>
              {state.error && (
                <Alert variant="destructive">{state.error.message}</Alert>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t pt-4">
                <Button
                  type="submit"
                  size="lg"
                  disabled={state.calculating}
                  className="h-11 flex-1 px-4 min-[470px]:flex-none"
                >
                  <Calculator aria-hidden="true" />
                  {state.calculating ? "Calculating…" : "Calculate"}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  disabled={!canSave}
                  onClick={saveCurrent}
                  className="h-11 flex-1 bg-card px-4 min-[470px]:flex-none"
                >
                  <Bookmark aria-hidden="true" />
                  {save.pending ? "Saving…" : "Save Scenario"}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="ghost"
                  onClick={clearProposal}
                  disabled={!canClear}
                  className="h-11 px-3 text-muted-foreground min-[470px]:ml-auto"
                >
                  <RotateCcw aria-hidden="true" />
                  Clear
                </Button>
              </div>
              {saveError && <Alert variant="destructive">{saveError}</Alert>}
              {save.saved && (
                <p role="status" className="text-sm font-medium text-primary">
                  {save.saved.inputs === state.inputs
                    ? "Scenario saved."
                    : `Scenario saved for the earlier proposal (${formatDecimal(save.saved.totalExpenditure, "$")}).`}
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        <div aria-live="polite" className="min-w-0">
          {state.result ? (
            <CalculationResults
              calculation={state.result.calculation}
              outdated={state.result.inputs !== state.inputs}
            />
          ) : (
            <Card className="calculator-panel h-full">
              <CardHeader>
                <ResultsHeading />
              </CardHeader>
              <CardContent className="flex flex-1 flex-col items-center justify-center rounded-xl px-5 py-9 text-center lg:pb-16">
                <span className="mb-4 grid size-16 place-items-center rounded-2xl border border-[#d3e6df] bg-[#eaf4ef] text-primary">
                  <ChartColumn
                    aria-hidden="true"
                    className="size-8"
                    strokeWidth={1.5}
                  />
                </span>
                <p className="text-base font-semibold">No calculation yet</p>
                <p className="mt-1.5 max-w-64 leading-relaxed text-muted-foreground">
                  Enter your proposal details and select Calculate to see your
                  costs and budget impact.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      <ScenarioHistory
        history={history}
        opening={opening}
        openError={openError}
        onRetry={() => {
          setOpenError(null);
          void refreshHistory();
        }}
        onOpen={openScenario}
        onDeleted={forgetScenario}
      />
    </div>
  );
}
