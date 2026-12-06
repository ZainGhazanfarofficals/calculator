"use client";

import {
  ArrowUpRight,
  FolderOpen,
  History,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDecimal } from "../lib/training/display";
import {
  loadScenarioHistory,
  removeScenario,
  type ScenarioReply,
} from "../lib/training/scenario-client";
import type { ScenarioSummary } from "../lib/training/types";
import { Alert } from "./ui/alert";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader } from "./ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

type HistoryState = {
  items: ScenarioSummary[];
  error: string | null;
  loading: boolean;
};

function applyHistory(
  previous: HistoryState,
  response: ScenarioReply<{ items: ScenarioSummary[] }>,
): HistoryState {
  return response.ok
    ? { items: response.data.items, error: null, loading: false }
    : { ...previous, error: response.error.message, loading: false };
}

export function useScenarioHistory() {
  const [history, setHistory] = useState<HistoryState>({
    items: [],
    error: null,
    loading: true,
  });
  const initial = useRef<ReturnType<typeof loadScenarioHistory> | null>(null);
  const sequence = useRef(0);

  useEffect(() => {
    let cancelled = false;
    // Reuse the bootstrap request when React checks effect cleanup in development.
    initial.current ??= loadScenarioHistory();
    void initial.current.then((response) => {
      if (!cancelled && sequence.current === 0)
        setHistory((previous) => applyHistory(previous, response));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshHistory() {
    const request = ++sequence.current;
    setHistory((previous) => ({ ...previous, error: null, loading: true }));
    const response = await loadScenarioHistory();
    if (request === sequence.current)
      setHistory((previous) => applyHistory(previous, response));
    return response;
  }

  function forgetScenario(id: string) {
    setHistory((previous) => ({
      ...previous,
      items: previous.items.filter((item) => item.id !== id),
    }));
    void refreshHistory();
  }

  return { history, refreshHistory, forgetScenario };
}

const formatSavedAt = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function proposalLabel(item: ScenarioSummary) {
  return `${item.employeeCount} ${item.employeeCount === "1" ? "employee" : "employees"}`;
}

export function ScenarioHistory({
  history,
  opening,
  openError,
  onRetry,
  onOpen,
  onDeleted,
}: {
  history: HistoryState;
  opening: string | null;
  openError: string | null;
  onRetry: () => void;
  onOpen: (id: string) => void;
  onDeleted: (id: string) => void;
}) {
  const [candidate, setCandidate] = useState<ScenarioSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const cancelButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const deleted = useRef(false);

  async function confirmDelete() {
    if (!candidate || deleting) return;

    setDeleting(true);
    setDeleteError(null);
    const response = await removeScenario(candidate.id);
    setDeleting(false);
    if (!response.ok) {
      setDeleteError(response.error.message);
      if (response.error.code === "SCENARIO_NOT_FOUND") onRetry();
      return;
    }

    deleted.current = true;
    onDeleted(candidate.id);
    setNotice("Scenario deleted.");
    setCandidate(null);
  }

  return (
    <section aria-labelledby="scenario-history">
      <Card className="calculator-panel">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="scenario-history"
              ref={heading}
              tabIndex={-1}
              className="flex scroll-mt-5 items-center gap-2.5 text-xl font-semibold tracking-tight"
            >
              <History aria-hidden="true" className="size-5 text-primary" />
              Scenario history
            </h2>
            {!history.error && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 bg-card px-3"
                disabled={history.loading}
                onClick={onRetry}
              >
                <RefreshCw aria-hidden="true" />
                Refresh history
              </Button>
            )}
          </div>
          <p className="mt-1 text-muted-foreground">
            Saved scenarios are available in this browser session.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <p
            role="status"
            className={notice ? "text-sm font-medium text-primary" : "sr-only"}
          >
            {notice}
          </p>
          {history.loading && (
            <p role="status" className="text-muted-foreground">
              Loading scenario history…
            </p>
          )}
          {history.error && (
            <>
              <Alert variant="destructive">{history.error}</Alert>
              <Button size="sm" variant="outline" onClick={onRetry}>
                Retry history
              </Button>
            </>
          )}
          {openError && <Alert variant="destructive">{openError}</Alert>}
          {!history.loading && !history.error && history.items.length === 0 && (
            <div className="flex items-start gap-3 rounded-lg border border-dashed border-input bg-muted/45 p-4 sm:items-center">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                <FolderOpen aria-hidden="true" className="size-5" />
              </span>
              <div>
                <p className="font-semibold">No saved scenarios yet.</p>
                <p className="mt-0.5 text-muted-foreground">
                  Save a calculation to keep a copy here.
                </p>
              </div>
            </div>
          )}
          {history.items.length > 0 && (
            <ul
              role="list"
              className="divide-y divide-border overflow-hidden rounded-lg border"
            >
              {history.items.map((item) => {
                const savedAt = formatSavedAt.format(new Date(item.savedAt));
                const proposal = proposalLabel(item);
                return (
                  <li
                    key={item.id}
                    className="grid min-w-0 gap-x-5 gap-y-2 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,auto)_auto] sm:items-center sm:px-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {proposal} · {item.trainingHours} hours
                      </p>
                      <time
                        dateTime={item.savedAt}
                        className="text-xs text-muted-foreground"
                      >
                        {savedAt}
                      </time>
                    </div>
                    <span className="max-w-full font-semibold tabular-nums [overflow-wrap:anywhere] sm:text-right">
                      {formatDecimal(item.totalExpenditure, "$")}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-11 bg-card px-3"
                        disabled={opening !== null}
                        aria-label={`Open scenario for ${proposal}, saved ${savedAt}`}
                        onClick={() => onOpen(item.id)}
                      >
                        {opening === item.id ? "Opening…" : "Open"}
                        <ArrowUpRight aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-11 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        disabled={opening !== null}
                        aria-label={`Delete scenario for ${proposal}, saved ${savedAt}`}
                        onClick={(event) => {
                          trigger.current = event.currentTarget;
                          deleted.current = false;
                          setNotice("");
                          setDeleteError(null);
                          setCandidate(item);
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                        Delete
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
      <Dialog
        open={candidate !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setCandidate(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          initialFocus={cancelButton}
          finalFocus={() =>
            deleted.current || !trigger.current?.isConnected
              ? heading.current
              : trigger.current
          }
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              Delete scenario?
            </DialogTitle>
            {candidate && (
              <DialogDescription>
                Permanently remove the saved scenario for{" "}
                {proposalLabel(candidate)} and {candidate.trainingHours} hours
                from this browser&apos;s history.
              </DialogDescription>
            )}
          </DialogHeader>
          {deleteError && <Alert variant="destructive">{deleteError}</Alert>}
          <DialogFooter>
            <Button
              ref={cancelButton}
              type="button"
              variant="outline"
              className="h-11"
              disabled={deleting}
              onClick={() => setCandidate(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11"
              disabled={deleting}
              onClick={confirmDelete}
            >
              <Trash2 aria-hidden="true" />
              {deleting ? "Deleting…" : "Delete scenario"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
