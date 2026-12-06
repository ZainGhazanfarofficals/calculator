import { ArrowDown, Calculator } from "lucide-react";
import { TrainingCalculator } from "../components/training-calculator";

export default function Home() {
  return (
    <main className="min-h-screen">
      <header className="calculator-hero text-white">
        <div className="border-b border-white/15">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
            <div className="flex items-center gap-2.5 text-sm font-semibold tracking-tight">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#bce6d7] text-[#163d39]">
                <Calculator aria-hidden="true" className="size-[18px]" />
              </span>
              Training budget
            </div>
            <a
              href="#scenario-history"
              className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-[#d1e9e3] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#bce6d7]"
            >
              <span className="hidden sm:inline">Scenario history</span>
              <span className="sm:hidden">History</span>
              <ArrowDown aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
        <div className="relative mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-11">
          <h1 className="max-w-2xl text-[clamp(2rem,5vw,3.65rem)] leading-[1.05] font-semibold tracking-[-0.055em] text-balance">
            Employee Training
            <br className="hidden sm:inline" /> Budget Calculator
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#c4dcd6] sm:mt-4 sm:text-base">
            Estimate training costs, compare them with your budget, and save
            scenarios for review.
          </p>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 pt-5 pb-12 sm:px-8 sm:pt-7">
        <TrainingCalculator />
      </div>
    </main>
  );
}
