import { afterEach, expect, test, vi } from "vitest";
import { baseline } from "../../../tests/fixtures/training";
import {
  loadScenario,
  loadScenarioHistory,
  saveScenario,
} from "./scenario-client";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function waitForAbort(signal?: AbortSignal | null) {
  return new Promise<never>((_, reject) => {
    if (!signal) return reject(new Error("Missing deadline"));
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });
  });
}

const scenarioId = "000000000000000000000001";
const requestId = "00000000-0000-4000-8000-000000000001";

test.each([
  {
    name: "save",
    send: () => saveScenario(baseline, requestId),
    message: "The save could not be confirmed. Try again.",
  },
  {
    name: "open",
    send: () => loadScenario(scenarioId),
    message: "The scenario could not be opened. Try again.",
  },
  {
    name: "history without Web Locks",
    send: loadScenarioHistory,
    message: "Scenario history is unavailable. Try again.",
  },
])(
  "$name can return a retryable error if the response stalls",
  async ({ send, message }) => {
    const controller = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    vi.stubGlobal("navigator", {});
    const fetch = vi.fn((_path: string, options?: RequestInit) =>
      waitForAbort(options?.signal),
    );
    vi.stubGlobal("fetch", fetch);

    const result = send();
    controller.abort();
    expect(fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ signal: controller.signal }),
    );
    await expect(result).resolves.toEqual({ ok: false, error: { message } });
  },
);

test("history returns a retryable error if another tab holds the lock until the deadline", async () => {
  const controller = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
  const request = vi.fn((_name: string, options: LockOptions) =>
    waitForAbort(options.signal),
  );
  const fetch = vi.fn();
  vi.stubGlobal("navigator", { locks: { request } });
  vi.stubGlobal("fetch", fetch);

  const result = loadScenarioHistory();
  controller.abort();
  expect(request).toHaveBeenCalledWith(
    "training-budget-history",
    { signal: controller.signal },
    expect.any(Function),
  );
  expect(fetch).not.toHaveBeenCalled();
  await expect(result).resolves.toEqual({
    ok: false,
    error: { message: "Scenario history is unavailable. Try again." },
  });
});
