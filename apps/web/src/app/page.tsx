"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  encodeHistoricalMessage,
  getDefaultHistoricalSettings,
} from "@restless/enigma";
import {
  ArrowRight,
  Cpu,
  Lock,
  Pause,
  Play,
  Radar,
  SkipForward,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SplitFlapDisplay } from "@/components/flipboard/split-flap";
import { HERO_PHRASES } from "@/lib/phrases";
import { playFlapClack } from "@/lib/sound";

export default function HomePage() {
  const settings = useMemo(() => getDefaultHistoricalSettings(), []);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [customLine, setCustomLine] = useState("");

  useEffect(() => {
    if (paused || customLine.trim()) return;
    const id = window.setInterval(() => {
      setPhraseIdx((i) => (i + 1) % HERO_PHRASES.length);
    }, 3800);
    return () => window.clearInterval(id);
  }, [paused, customLine]);

  const activePlain = customLine.trim()
    ? customLine.toUpperCase()
    : HERO_PHRASES[phraseIdx]!;

  const activeCipher = useMemo(
    () => encodeHistoricalMessage(activePlain, settings),
    [activePlain, settings],
  );

  const stepNext = () => {
    setCustomLine("");
    playFlapClack();
    setPhraseIdx((i) => (i + 1) % HERO_PHRASES.length);
  };

  return (
    <div className="animate-rise space-y-14">
      {/* Hero section */}
      <section className="space-y-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="live">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                Station X · Hut 8 Instrument
              </Badge>
              <Badge variant="muted">Wehrmacht Enigma I · Turing Bombe</Badge>
            </div>

            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-[#ece8df] sm:text-5xl sm:leading-[1.06]">
              Authentic Enigma I.
              <span className="block text-amber-300">
                Real Turing-Welchman Bombe.
              </span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-zinc-400">
              V3 rebuilds the cipher core to genuine Wehrmacht Enigma I spec —
              Rotors I–V, UKW-A/B/C, Ringstellung, middle-rotor double-stepping,
              and 10 Steckerbrett cables — paired with a diagonal-board Bombe
              that deduces plugboard wiring in milliseconds right in your browser.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button asChild size="lg">
              <Link href="/enigma">
                Open Enigma I
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/bombe">
                <Radar className="h-4 w-4" />
                Run Turing Bombe
              </Link>
            </Button>
          </div>
        </div>

        {/* Centerpiece Live Dual Solari Split-Flap Intercept Board */}
        <div className="instrument-panel overflow-hidden rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0c0e13] px-5 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#ece8df]">
                Live Solari Intercept Board
              </span>
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500 sm:inline">
                I·II·III / UKW-B / GEM / 6 CABLES
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customLine}
                onChange={(e) => setCustomLine(e.target.value.slice(0, 22))}
                placeholder="Type to hijack board…"
                aria-label="Type custom text to encrypt on live intercept board"
                className="h-7 w-40 rounded border border-white/10 bg-[#060709] px-2 font-mono text-[11px] uppercase text-amber-200 placeholder:text-zinc-600 focus:border-amber-400/50 focus:outline-none sm:w-48"
              />
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                title={paused ? "Resume cycling" : "Pause cycling"}
                className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#12151c] text-zinc-400 hover:border-white/25 hover:text-zinc-100 cursor-pointer"
              >
                {paused ? (
                  <Play className="h-3 w-3" />
                ) : (
                  <Pause className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={stepNext}
                title="Next intercept phrase"
                className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#12151c] text-zinc-400 hover:border-white/25 hover:text-zinc-100 cursor-pointer"
              >
                <SkipForward className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="space-y-4 p-4 sm:p-6">
            <SplitFlapDisplay
              text={activePlain}
              columns={22}
              maxRows={2}
              size="lg"
              staggerMs={18}
              sound
              label="Plaintext Feed"
              meta={customLine.trim() ? "MANUAL OVERRIDE" : `INTERCEPT ${String(phraseIdx + 1).padStart(2, "0")}/${HERO_PHRASES.length}`}
            />

            <SplitFlapDisplay
              text={activeCipher}
              columns={22}
              maxRows={2}
              size="lg"
              staggerMs={18}
              tone="emerald"
              label="Enigma I Ciphertext Output"
              meta="RECIPROCAL · ZERO SELF-ENCRYPTION"
            />
          </div>
        </div>

        {/* Key telemetry strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: "WWII Keyspace",
              value: "1.59 × 10²⁰",
              sub: "60 orders · 10 cables",
            },
            {
              label: "Bombe Rotor Sweep",
              value: "17,576",
              sub: "Per wheel order (~90ms)",
            },
            {
              label: "Legacy Speedup",
              value: "~33× Faster",
              sub: "Typed-array core tables",
            },
            {
              label: "Server Cost",
              value: "0 Servers",
              sub: "100% browser Web Worker",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="instrument-panel rounded-xl px-4 py-3.5"
            >
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                {item.label}
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-[#ece8df]">
                {item.value}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                {item.sub}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Two primary instrument bays */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="instrument-panel flex flex-col justify-between rounded-xl p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Badge>Bay 01 · Cipher</Badge>
              <Lock className="h-4 w-4 text-amber-400" />
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#ece8df]">
              Enigma I Console
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              Mount any 3 of Rotors I–V, dial Ringstellung, patch up to 10
              braided Steckerbrett cables, and watch every keystroke trace from
              QWERTZ key through reflector back to the glowing lamp — verified
              against the 1930 German Enigma manual.
            </p>
          </div>
          <div className="mt-6">
            <Button asChild variant="secondary">
              <Link href="/enigma">
                Launch Enigma I
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="instrument-panel flex flex-col justify-between rounded-xl p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Badge>Bay 02 · Cryptanalysis</Badge>
              <Cpu className="h-4 w-4 text-amber-400" />
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-[#ece8df]">
              Turing-Welchman Bombe
            </h2>
            <p className="text-sm leading-relaxed text-zinc-400">
              Slide a crib to eliminate self-encrypting crashes, inspect the
              live SVG menu loop graph, and run diagonal-board constraint
              propagation to recover wheel order, rotor start positions, and up
              to 10 plugboard cables — including the exact 10 cables commented
              out in the 2023 original.
            </p>
          </div>
          <div className="mt-6">
            <Button asChild variant="secondary">
              <Link href="/bombe">
                Launch Bombe Desk
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Project Lineage Ledger */}
      <section className="instrument-panel rounded-xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#ece8df]">
            Lineage // Four Generations of Restless Enigma
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            2023 → 2026
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="instrument-bay rounded-lg p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Dec 2023 – Jan 2024 · V1
            </div>
            <div className="mt-1 font-semibold text-[#ece8df]">
              Spring Boot + SvelteKit
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              First LLM-assisted build: Java REST API, STOMP WebSocket progress,
              1-cable brute-force loop, and a scaffolded DaisyUI form.
            </p>
          </div>

          <div className="instrument-bay rounded-lg p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Aug 2026 · V2 Reprise
            </div>
            <div className="mt-1 font-semibold text-[#ece8df]">
              Next.js + Web Worker
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Eliminated the backend, ported the 2023 engine to a TS monorepo,
              added split-flap displays, rotor dials, and resumable crib search.
            </p>
          </div>

          <div className="rounded-lg border border-amber-400/30 bg-amber-400/[0.05] p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
              Dec 2026 · V3 Hut 8
            </div>
            <div className="mt-1 font-semibold text-[#ece8df]">
              Authentic Enigma I + Diagonal Board
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
              True Wehrmacht mechanics (double-stepping, I–V, UKW-A/B/C, 10
              cables), live menu graph, two-phase Solari boards, and 33× faster
              legacy mode.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
