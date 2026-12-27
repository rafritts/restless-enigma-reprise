"use client";

import type {
  HistoricalRotorId,
  ReflectorId,
  SignalStepTrace,
} from "@restless/enigma";
import { Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface SignalTraceProps {
  trace: SignalStepTrace | null;
  rotors: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId];
  reflector: ReflectorId;
}

/**
 * Live electro-mechanical signal path strip showing the exact journey
 * of the latest keystroke through Plugboard -> R -> M -> L -> Reflector -> L^-1 -> M^-1 -> R^-1 -> Plugboard.
 */
export function SignalTrace({ trace, rotors, reflector }: SignalTraceProps) {
  if (!trace) {
    return (
      <div className="instrument-bay rounded-xl px-4 py-3 font-mono text-[11px] text-zinc-500">
        Signal path idle — type or click a QWERTZ key to trace the current loop.
      </div>
    );
  }

  const plugInSwapped = trace.input !== trace.afterPlugIn;
  const plugOutSwapped = trace.afterRightBack !== trace.output;

  const nodes = [
    { label: "KEY", val: trace.input, tone: "input" as const },
    {
      label: "PLUG",
      val: trace.afterPlugIn,
      tone: plugInSwapped ? ("swap" as const) : ("std" as const),
    },
    { label: `R·${rotors[2]}`, val: trace.afterRightFwd, tone: "std" as const },
    { label: `M·${rotors[1]}`, val: trace.afterMiddleFwd, tone: "std" as const },
    { label: `L·${rotors[0]}`, val: trace.afterLeftFwd, tone: "std" as const },
    { label: `UKW-${reflector}`, val: trace.afterReflector, tone: "ref" as const },
    { label: `L⁻¹`, val: trace.afterLeftBack, tone: "std" as const },
    { label: `M⁻¹`, val: trace.afterMiddleBack, tone: "std" as const },
    { label: `R⁻¹`, val: trace.afterRightBack, tone: "std" as const },
    {
      label: "PLUG",
      val: trace.output,
      tone: plugOutSwapped ? ("swap" as const) : ("std" as const),
    },
    { label: "LAMP", val: trace.output, tone: "out" as const },
  ];

  return (
    <div className="instrument-bay rounded-xl p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
            Last Keystroke Circuit Trace
          </span>
          <span className="font-mono text-[10px] text-zinc-500">
            {trace.rotorsBefore.join("")} → {trace.rotorsAfter.join("")}
          </span>
        </div>
        {trace.doubleStepped && (
          <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-200">
            <Zap className="h-3 w-3" />
            Double-Step Anomaly
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {nodes.map((node, i) => (
          <div key={`${node.label}-${i}`} className="flex items-center gap-1">
            <div
              className={cn(
                "flex min-w-[44px] flex-col items-center rounded-md border px-1.5 py-1 font-mono",
                node.tone === "input" &&
                  "border-white/20 bg-white/[0.06] text-zinc-100",
                node.tone === "swap" &&
                  "border-sky-400/40 bg-sky-400/12 text-sky-200",
                node.tone === "ref" &&
                  "border-amber-400/45 bg-amber-400/15 text-amber-200",
                node.tone === "out" &&
                  "border-emerald-400/45 bg-emerald-400/15 text-emerald-200",
                node.tone === "std" &&
                  "border-white/[0.08] bg-[#0e1117] text-zinc-300",
              )}
            >
              <span className="text-[8px] uppercase tracking-wider opacity-65">
                {node.label}
              </span>
              <span className="text-sm font-bold leading-tight">{node.val}</span>
            </div>
            {i < nodes.length - 1 && (
              <span className="font-mono text-[10px] text-zinc-600">→</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
