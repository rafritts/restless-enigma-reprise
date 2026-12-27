"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  buildBombeMenu,
  encodeHistoricalMessage,
  encodeMessage,
  findCribAlignments,
  HISTORICAL_ROTOR_IDS,
  plugboardPairs,
  totalBombeSettings,
  type BombeProgress,
  type BombeResult,
  type BombeSearchCursor,
  type EngineMode,
  type HistoricalRotorId,
  type ReflectorId,
  type TuringBombeProgress,
  type TuringBombeResult,
  type TuringBombeStop,
} from "@restless/enigma";
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  PauseCircle,
  Play,
  Radar,
  SkipForward,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { SplitFlapDisplay } from "@/components/flipboard/split-flap";
import { HighlightedText } from "@/components/bombe/highlighted-text";
import { ScanLines } from "@/components/bombe/scan-lines";
import { MenuGraph } from "@/components/bombe/menu-graph";
import { CribAligner } from "@/components/bombe/crib-aligner";
import {
  HISTORICAL_SCENARIOS,
  LEGACY_SCENARIOS,
} from "@/lib/scenarios";
import { formatDuration, formatNumber, cn } from "@/lib/utils";
import {
  clearBombeHandoff,
  loadBombeHandoff,
  saveEnigmaHandoff,
} from "@/lib/handoff";
import type { BombeWorkerIn, BombeWorkerOut } from "@/workers/bombe.worker";
import { playBombeStop, playRotorTick } from "@/lib/sound";

const REFLECTORS: ReflectorId[] = ["A", "B", "C"];

const DEFAULT_HIST_SCENARIO = HISTORICAL_SCENARIOS[0]!;
const DEFAULT_HIST_CIPHER = encodeHistoricalMessage(
  DEFAULT_HIST_SCENARIO.plaintext,
  DEFAULT_HIST_SCENARIO.settings,
);

export function BombeConsole() {
  const router = useRouter();
  const legacyTotal = useMemo(() => totalBombeSettings(), []);

  const [mode, setMode] = useState<EngineMode>("historical");
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    DEFAULT_HIST_SCENARIO.id,
  );
  const [encodedMessage, setEncodedMessage] = useState(DEFAULT_HIST_CIPHER);
  const [crib, setCrib] = useState(DEFAULT_HIST_SCENARIO.suggestedCrib);

  // Turing-Welchman configuration
  const [reflector, setReflector] = useState<ReflectorId>("B");
  const [searchAllOrders, setSearchAllOrders] = useState<boolean>(false);
  const [fixedOrder, setFixedOrder] = useState<
    [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId]
  >(["I", "II", "III"]);
  const [rings, setRings] = useState<[string, string, string]>(["A", "A", "A"]);
  const [pinnedOffset, setPinnedOffset] = useState<number | null>(null);

  // Execution state
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Turing-Welchman telemetry & results
  const [turingProgress, setTuringProgress] =
    useState<TuringBombeProgress | null>(null);
  const [turingResult, setTuringResult] = useState<TuringBombeResult | null>(
    null,
  );
  const [selectedStopIndex, setSelectedStopIndex] = useState(0);

  // Legacy brute-force telemetry & results
  const [legacyProgress, setLegacyProgress] = useState<BombeProgress | null>(
    null,
  );
  const [legacyResult, setLegacyResult] = useState<BombeResult | null>(null);
  const [resumeCursor, setResumeCursor] = useState<BombeSearchCursor | null>(
    null,
  );

  const workerRef = useRef<Worker | null>(null);

  const clearRunState = useCallback(() => {
    setTuringProgress(null);
    setTuringResult(null);
    setSelectedStopIndex(0);
    setLegacyProgress(null);
    setLegacyResult(null);
    setResumeCursor(null);
    setError(null);
  }, []);

  // Load incoming Enigma -> Bombe handoff if present
  useEffect(() => {
    const handoff = loadBombeHandoff();
    let rafId: number | null = null;
    if (handoff?.ciphertext) {
      clearBombeHandoff();
      rafId = window.requestAnimationFrame(() => {
        setMode(handoff.mode);
        setEncodedMessage(handoff.ciphertext);
        if (handoff.suggestedCrib) setCrib(handoff.suggestedCrib);
        if (handoff.historicalSettings) {
          setReflector(handoff.historicalSettings.reflector);
          setFixedOrder([...handoff.historicalSettings.rotors]);
          setRings([...handoff.historicalSettings.rings]);
          setSearchAllOrders(false);
        }
        setSelectedScenarioId("");
        setPinnedOffset(null);
        clearRunState();
      });
    }
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      workerRef.current?.terminate();
    };
  }, [clearRunState]);

  // Live crib alignment & Turing-Welchman menu preview
  const alignments = useMemo(() => {
    if (mode !== "historical" || !encodedMessage.trim() || !crib.trim()) {
      return [];
    }
    return findCribAlignments(encodedMessage, crib);
  }, [mode, encodedMessage, crib]);

  const previewMenu = useMemo(() => {
    if (mode !== "historical" || alignments.length === 0) return null;
    if (pinnedOffset !== null) {
      const pinned = alignments.find(
        (a) => a.alphaOffset === pinnedOffset && a.valid,
      );
      if (pinned) return buildBombeMenu(encodedMessage, crib, pinned.alphaOffset);
    }
    const valid = alignments.filter((a) => a.valid);
    const spaceMatched = valid.filter((a) => a.matchesWordSpacing);
    const target = spaceMatched[0] ?? valid[0];
    if (!target) return null;
    return buildBombeMenu(encodedMessage, crib, target.alphaOffset);
  }, [mode, alignments, pinnedOffset, encodedMessage, crib]);

  const ensureWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(
      new URL("../../workers/bombe.worker.ts", import.meta.url),
    );
    worker.onmessage = (ev: MessageEvent<BombeWorkerOut>) => {
      const data = ev.data;
      if (data.type === "turing-progress") {
        setTuringProgress(data.progress);
      } else if (data.type === "turing-done") {
        setTuringResult(data.result);
        setSelectedStopIndex(0);
        setRunning(false);
        if (data.result.stops.length > 0) playBombeStop();
      } else if (data.type === "legacy-progress") {
        setLegacyProgress(data.progress);
      } else if (data.type === "legacy-done") {
        setLegacyResult(data.result);
        setResumeCursor(data.result.resumeCursor);
        setLegacyProgress((p) => ({
          numberOfAttempts: data.result.numberOfAttempts,
          totalSettings: p?.totalSettings ?? legacyTotal,
          elapsedMs: data.result.elapsedMs,
          matchesFound: data.result.matchIndex,
          status:
            data.result.bombeResultStatus === "INTERRUPTED"
              ? "USER_INTERRUPTED"
              : "COMPLETE",
          currentSetting: data.result.settings,
        }));
        setRunning(false);
        if (data.result.bombeResultStatus === "SUCCESS") playBombeStop();
      } else if (data.type === "error") {
        setError(data.message);
        setRunning(false);
      }
    };
    workerRef.current = worker;
    return worker;
  }, [legacyTotal]);

  const loadHistoricalScenario = (id: string) => {
    const s = HISTORICAL_SCENARIOS.find((x) => x.id === id);
    if (!s) return;
    playRotorTick();
    setSelectedScenarioId(id);
    setEncodedMessage(encodeHistoricalMessage(s.plaintext, s.settings));
    setCrib(s.suggestedCrib);
    setReflector(s.settings.reflector);
    setFixedOrder([...s.settings.rotors]);
    setRings([...s.settings.rings]);
    setSearchAllOrders(Boolean(s.searchAllOrders));
    setPinnedOffset(null);
    clearRunState();
  };

  const loadLegacyScenario = (id: string) => {
    const s = LEGACY_SCENARIOS.find((x) => x.id === id);
    if (!s) return;
    playRotorTick();
    setSelectedScenarioId(id);
    setEncodedMessage(encodeMessage(s.plaintext, s.settings));
    setCrib(s.suggestedCrib);
    clearRunState();
  };

  const switchMode = (nextMode: EngineMode) => {
    if (running || nextMode === mode) return;
    playRotorTick();
    setMode(nextMode);
    if (nextMode === "historical") {
      loadHistoricalScenario("biscay-6");
    } else {
      loadLegacyScenario("legacy-weather");
    }
  };

  const setOrderSlot = (slot: 0 | 1 | 2, id: HistoricalRotorId) => {
    setFixedOrder((prev) => {
      const next: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId] = [
        ...prev,
      ];
      const existing = next.indexOf(id);
      if (existing !== -1 && existing !== slot) {
        next[existing] = next[slot]!;
      }
      next[slot] = id;
      return next;
    });
    clearRunState();
  };

  const runTuring = () => {
    if (!encodedMessage.trim()) {
      setError("Paste ciphertext or load a preset intercept first.");
      return;
    }
    const cleanCrib = crib.toUpperCase().replace(/[^A-Z]/g, "");
    if (cleanCrib.length < 4) {
      setError("Enter a crib of at least 4 letters for the Bombe menu.");
      return;
    }
    const validAlignments = alignments.filter((a) => a.valid);
    if (validAlignments.length === 0) {
      setError(
        "Every crib alignment has a self-encrypting crash (impossible on Enigma). Check your crib or ciphertext.",
      );
      return;
    }

    clearRunState();
    setRunning(true);
    const worker = ensureWorker();
    const msg: BombeWorkerIn = {
      type: "start-turing",
      ciphertext: encodedMessage,
      crib: crib.trim(),
      reflector,
      rings,
      rotorOrder: searchAllOrders ? "ALL" : fixedOrder,
      pinnedAlphaOffset: pinnedOffset,
      maxCables: 10,
    };
    worker.postMessage(msg);
  };

  const runLegacy = (from: BombeSearchCursor | null) => {
    if (!encodedMessage.trim()) {
      setError("Paste ciphertext or load a scenario first.");
      return;
    }
    if (!crib.trim()) {
      setError("Enter a search crib.");
      return;
    }
    setError(null);
    if (!from) {
      setLegacyResult(null);
      setLegacyProgress({
        numberOfAttempts: 0,
        totalSettings: legacyTotal,
        elapsedMs: 0,
        matchesFound: 0,
        currentSetting: {
          rotor1Position: "A",
          rotor2Position: "A",
          rotor3Position: "A",
          plugboardSwaps: {},
        },
        status: "STARTED",
      });
    }
    setRunning(true);
    const worker = ensureWorker();
    const msg: BombeWorkerIn = {
      type: "start-legacy",
      message: encodedMessage,
      crib: crib.trim(),
      resumeFrom: from,
    };
    worker.postMessage(msg);
  };

  const interrupt = () => {
    workerRef.current?.postMessage({ type: "cancel" } satisfies BombeWorkerIn);
  };

  const openStopInEnigma = (stop: TuringBombeStop) => {
    saveEnigmaHandoff({
      mode: "historical",
      message: encodedMessage,
      historicalSettings: stop.settings,
    });
    router.push("/enigma");
  };

  const openLegacyInEnigma = (res: BombeResult) => {
    saveEnigmaHandoff({
      mode: "legacy",
      message: encodedMessage,
      legacySettings: res.settings,
    });
    router.push("/enigma");
  };

  // Telemetry display helpers
  const activeStop: TuringBombeStop | null =
    mode === "historical" && turingResult && turingResult.stops.length > 0
      ? (turingResult.stops[selectedStopIndex] ?? turingResult.stops[0]!)
      : null;

  const progressPct =
    mode === "historical"
      ? turingProgress && turingProgress.totalPositions > 0
        ? (turingProgress.positionsTested / turingProgress.totalPositions) * 100
        : turingResult && turingResult.totalPositions > 0
          ? (turingResult.positionsTested / turingResult.totalPositions) * 100
          : 0
      : legacyProgress
        ? (legacyProgress.numberOfAttempts / legacyProgress.totalSettings) * 100
        : 0;

  const drumText =
    mode === "historical"
      ? running && turingProgress
        ? turingProgress.currentPositions.join("")
        : activeStop
          ? activeStop.positions.join("")
          : turingProgress
            ? turingProgress.currentPositions.join("")
            : "AAA"
      : legacyProgress
        ? `${legacyProgress.currentSetting.rotor1Position}${legacyProgress.currentSetting.rotor2Position}${legacyProgress.currentSetting.rotor3Position}`
        : "AAA";

  const drumOrderLabel =
    mode === "historical"
      ? running && turingProgress
        ? turingProgress.currentOrder.join(" · ")
        : activeStop
          ? activeStop.rotorOrder.join(" · ")
          : searchAllOrders
            ? "ALL 60 ORDERS"
            : fixedOrder.join(" · ")
      : "LEGACY I · II · III";

  const attemptsCount =
    mode === "historical"
      ? (turingProgress?.positionsTested ?? turingResult?.positionsTested ?? 0)
      : (legacyProgress?.numberOfAttempts ?? 0);

  const elapsedMs =
    mode === "historical"
      ? (turingResult?.elapsedMs ?? turingProgress?.elapsedMs ?? 0)
      : (legacyResult?.elapsedMs ?? legacyProgress?.elapsedMs ?? 0);

  const ratePerSec =
    elapsedMs > 0 ? Math.round((attemptsCount / elapsedMs) * 1000) : 0;

  const canContinueLegacy =
    mode === "legacy" &&
    !running &&
    resumeCursor !== null &&
    (legacyResult?.bombeResultStatus === "SUCCESS" ||
      legacyResult?.bombeResultStatus === "INTERRUPTED");

  const statusBadge = (() => {
    if (running) return <Badge variant="live">Relays Active</Badge>;
    if (mode === "historical") {
      if (turingResult?.status === "SUCCESS")
        return (
          <Badge variant="success">
            {turingResult.stops.length}{" "}
            {turingResult.stops.length === 1 ? "Stop" : "Stops"}
          </Badge>
        );
      if (turingResult?.status === "INTERRUPTED")
        return <Badge variant="muted">Halted</Badge>;
      if (turingResult?.status === "FAILURE")
        return <Badge variant="danger">No Valid Stop</Badge>;
      return <Badge variant="muted">Standby</Badge>;
    }
    if (legacyResult?.bombeResultStatus === "SUCCESS")
      return <Badge variant="success">Crib Hit #{legacyResult.matchIndex}</Badge>;
    if (legacyResult?.bombeResultStatus === "INTERRUPTED")
      return <Badge variant="muted">Interrupted</Badge>;
    if (legacyResult?.bombeResultStatus === "FAILURE")
      return <Badge variant="danger">Space Exhausted</Badge>;
    return <Badge variant="muted">Standby</Badge>;
  })();

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="live">02 // Hut 8 Bombe Desk</Badge>
            <Badge variant="muted">
              {mode === "historical"
                ? "Turing-Welchman Menu + Diagonal Board"
                : "Legacy Brute-Force Engine (33× Accelerated)"}
            </Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#ece8df] sm:text-3xl">
            {mode === "historical"
              ? "Turing-Welchman Bombe"
              : "Legacy Brute-Force Bombe"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-400">
            {mode === "historical"
              ? "Eliminates self-encrypting crib crashes, builds a loop menu, and uses diagonal-board constraint propagation to crack up to 10 Steckerbrett cables without brute-forcing plugboards."
              : "Replays the 2023 Restless Enigma brute-force sweep across 5,729,776 rotor × 1-cable settings — now accelerated ~33× with typed-array tables and resumable cursors."}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          <div className="inline-flex rounded-lg border border-white/10 bg-[#0c0e13] p-1">
            <button
              type="button"
              disabled={running}
              onClick={() => switchMode("historical")}
              className={cn(
                "rounded-md px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition cursor-pointer disabled:opacity-40",
                mode === "historical"
                  ? "bg-amber-400/18 text-amber-200 ring-1 ring-inset ring-amber-400/35"
                  : "text-zinc-400 hover:text-zinc-200",
              )}
            >
              Turing-Welchman (10 Cables)
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => switchMode("legacy")}
              className={cn(
                "rounded-md px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition cursor-pointer disabled:opacity-40",
                mode === "legacy"
                  ? "bg-amber-400/18 text-amber-200 ring-1 ring-inset ring-amber-400/35"
                  : "text-zinc-400 hover:text-zinc-200",
              )}
            >
              Legacy 2023 (1 Cable)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-amber-400/75" />
            <select
              aria-label="Load Bombe intercept scenario"
              disabled={running}
              value={selectedScenarioId}
              onChange={(e) => {
                if (mode === "historical") {
                  loadHistoricalScenario(e.target.value);
                } else {
                  loadLegacyScenario(e.target.value);
                }
              }}
              className="h-8 rounded-md border border-white/10 bg-[#0d1016] px-2.5 font-mono text-xs text-zinc-200 focus:border-amber-400/50 focus:outline-none cursor-pointer disabled:opacity-40"
            >
              <option value="" disabled>
                Load intercept preset…
              </option>
              {mode === "historical"
                ? HISTORICAL_SCENARIOS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.title}
                    </option>
                  ))
                : LEGACY_SCENARIOS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main two-column desk: Intercept & Menu | Drum Telemetry */}
      <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
        {/* Left: Intercept input, wheel scope, crib aligner & menu */}
        <Card>
          <CardHeader>
            <CardTitle>Intercept &amp; Crib Specification</CardTitle>
            <CardDescription>
              {mode === "historical"
                ? "Provide ciphertext and a known-plaintext crib (longer cribs build denser loops)."
                : "Provide legacy ciphertext and a known plaintext substring."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cipher">Intercepted Ciphertext</Label>
              <Textarea
                id="cipher"
                value={encodedMessage}
                onChange={(e) => {
                  setEncodedMessage(e.target.value);
                  setSelectedScenarioId("");
                  setPinnedOffset(null);
                  clearRunState();
                }}
                placeholder="Paste Enigma ciphertext or load a preset above…"
                className="min-h-[92px] text-xs uppercase tracking-wider"
                disabled={running}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="crib">Known Plaintext Crib</Label>
              <Input
                id="crib"
                value={crib}
                onChange={(e) => {
                  setCrib(e.target.value.toUpperCase());
                  setPinnedOffset(null);
                  clearRunState();
                }}
                placeholder="e.g. WEATHER REPORT"
                className="uppercase tracking-wider"
                disabled={running}
              />
            </div>

            {mode === "historical" && (
              <div className="instrument-bay space-y-3 rounded-xl p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                    Wheel Order &amp; Reflector Scope
                  </span>
                  <div className="flex items-center gap-1 rounded border border-white/10 bg-[#0b0d12] p-0.5">
                    {REFLECTORS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={running}
                        onClick={() => {
                          setReflector(r);
                          clearRunState();
                        }}
                        className={cn(
                          "rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition cursor-pointer disabled:opacity-40",
                          reflector === r
                            ? "bg-amber-400/20 text-amber-200"
                            : "text-zinc-500 hover:text-zinc-300",
                        )}
                      >
                        UKW-{r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => {
                      setSearchAllOrders(false);
                      clearRunState();
                    }}
                    className={cn(
                      "rounded-md border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider transition cursor-pointer disabled:opacity-40",
                      !searchAllOrders
                        ? "border-amber-400/45 bg-amber-400/15 text-amber-200"
                        : "border-white/10 bg-[#10131a] text-zinc-400 hover:text-zinc-200",
                    )}
                  >
                    Known Order (17,576)
                  </button>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => {
                      setSearchAllOrders(true);
                      clearRunState();
                    }}
                    className={cn(
                      "rounded-md border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider transition cursor-pointer disabled:opacity-40",
                      searchAllOrders
                        ? "border-amber-400/45 bg-amber-400/15 text-amber-200"
                        : "border-white/10 bg-[#10131a] text-zinc-400 hover:text-zinc-200",
                    )}
                  >
                    All 60 Orders (I–V · 1.05M)
                  </button>
                </div>

                {!searchAllOrders && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {([0, 1, 2] as const).map((slot) => (
                      <div key={slot} className="space-y-1">
                        <span className="block font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                          {slot === 0 ? "Left" : slot === 1 ? "Middle" : "Right"}
                        </span>
                        <select
                          aria-label={`Rotor slot ${slot + 1}`}
                          disabled={running}
                          value={fixedOrder[slot]}
                          onChange={(e) =>
                            setOrderSlot(slot, e.target.value as HistoricalRotorId)
                          }
                          className="h-8 w-full rounded border border-white/10 bg-[#10131a] px-2 font-mono text-xs text-zinc-200 focus:border-amber-400/50 focus:outline-none cursor-pointer"
                        >
                          {HISTORICAL_ROTOR_IDS.map((id) => (
                            <option key={id} value={id}>
                              Rotor {id}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                {rings.join("") !== "AAA" && (
                  <div className="flex items-center justify-between border-t border-white/[0.06] pt-2 font-mono text-[10px] text-amber-300/90">
                    <span>Ringstellung active: {rings.join("-")}</span>
                    <button
                      type="button"
                      disabled={running}
                      onClick={() => {
                        setRings(["A", "A", "A"]);
                        clearRunState();
                      }}
                      className="underline hover:text-amber-200 cursor-pointer"
                    >
                      Reset to A-A-A
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === "historical" && (
              <CribAligner
                alignments={alignments}
                pinnedOffset={pinnedOffset}
                onSelectOffset={(off) => {
                  setPinnedOffset(off);
                  clearRunState();
                }}
                disabled={running}
              />
            )}

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!running ? (
                <>
                  <Button
                    size="lg"
                    onClick={() =>
                      mode === "historical" ? runTuring() : runLegacy(null)
                    }
                  >
                    <Play className="h-4 w-4" />
                    {mode === "historical"
                      ? turingResult
                        ? "Re-run Bombe"
                        : "Engage Turing Bombe"
                      : legacyResult
                        ? "Restart Sweep"
                        : "Run Legacy Sweep"}
                  </Button>
                  {canContinueLegacy && (
                    <Button
                      variant="secondary"
                      size="lg"
                      onClick={() => runLegacy(resumeCursor)}
                    >
                      <SkipForward className="h-4 w-4" />
                      Next Match
                    </Button>
                  )}
                </>
              ) : (
                <Button variant="danger" size="lg" onClick={interrupt}>
                  <Square className="h-4 w-4" />
                  Halt Relays
                </Button>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-300"
              >
                {error}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Right: Spinning Bombe Drum Telemetry + Menu Graph */}
        <div className="min-w-0 space-y-6">
          <Card className="relative overflow-hidden">
            <ScanLines active={running} />
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radar className="h-4 w-4 text-amber-400" />
                <div>
                  <CardTitle>Bombe Drum Telemetry</CardTitle>
                  <CardDescription>{drumOrderLabel}</CardDescription>
                </div>
              </div>
              {statusBadge}
            </CardHeader>

            <CardContent className="space-y-5">
              {/* 3 Mechanical Solari Bombe Drums */}
              <div className="instrument-bay flex flex-col items-center gap-3 rounded-xl p-4">
                <div className="flex w-full items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                  <span>Active Rotor Drums</span>
                  <span className="text-amber-300/90">
                    {progressPct.toFixed(1)}%
                  </span>
                </div>

                <div className="w-full max-w-[220px]">
                  <SplitFlapDisplay
                    text={drumText}
                    maxChars={3}
                    size="xl"
                    rapid={running}
                    tone={
                      !running &&
                      ((mode === "historical" && activeStop) ||
                        (mode === "legacy" &&
                          legacyResult?.bombeResultStatus === "SUCCESS"))
                        ? "emerald"
                        : "default"
                    }
                  />
                </div>

                {/* Progress bar */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                  />
                </div>
              </div>

              {/* Tabular telemetry grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
                <StatBox
                  label={mode === "historical" ? "Positions" : "Attempts"}
                  value={formatNumber(attemptsCount)}
                />
                <StatBox label="Elapsed" value={formatDuration(elapsedMs)} />
                <StatBox
                  label="Throughput"
                  value={ratePerSec > 0 ? `${formatNumber(ratePerSec)}/s` : "—"}
                />
                <StatBox
                  label={mode === "historical" ? "Bombe Stops" : "Crib Hits"}
                  value={
                    mode === "historical"
                      ? String(
                          turingResult?.stops.length ??
                            turingProgress?.stopsFound ??
                            0,
                        )
                      : String(
                          legacyProgress?.matchesFound ??
                            legacyResult?.matchIndex ??
                            0,
                        )
                  }
                />
              </div>

              {mode === "historical" && <MenuGraph menu={previewMenu} />}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Turing-Welchman Stop Output — Full-Width Solari Board + Deduced Steckerbrett */}
      {mode === "historical" && turingResult && (
        <Card
          className={cn(
            turingResult.status === "SUCCESS" && "border-emerald-400/30",
            turingResult.status === "FAILURE" && "border-red-500/30",
          )}
        >
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {turingResult.status === "SUCCESS" && (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              )}
              {turingResult.status === "FAILURE" && (
                <XCircle className="h-5 w-5 text-red-400" />
              )}
              {turingResult.status === "INTERRUPTED" && (
                <PauseCircle className="h-5 w-5 text-amber-300" />
              )}
              <div>
                <CardTitle>
                  {activeStop
                    ? `Bombe Stop #${selectedStopIndex + 1} of ${turingResult.stops.length} · Key Verified`
                    : turingResult.status === "INTERRUPTED"
                      ? "Bombe Sweep Halted"
                      : "No Consistent Stop Found"}
                </CardTitle>
                <CardDescription>
                  Tested {formatNumber(turingResult.positionsTested)} rotor
                  positions across {turingResult.alignmentsTested} crib{" "}
                  {turingResult.alignmentsTested === 1
                    ? "alignment"
                    : "alignments"}{" "}
                  in {formatDuration(turingResult.elapsedMs)}
                </CardDescription>
              </div>
            </div>

            {activeStop && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openStopInEnigma(activeStop)}
              >
                Open Key in Enigma I
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </CardHeader>

          {activeStop && (
            <CardContent className="space-y-5">
              {/* Stop switcher if multiple stops occurred */}
              {turingResult.stops.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Ranked Stops:
                  </span>
                  {turingResult.stops.slice(0, 10).map((s, idx) => (
                    <button
                      key={`${s.rotorOrder.join("")}-${s.positions.join("")}-${s.cribAlphaOffset}-${idx}`}
                      type="button"
                      onClick={() => setSelectedStopIndex(idx)}
                      className={cn(
                        "rounded border px-2 py-1 font-mono text-[11px] transition cursor-pointer",
                        idx === selectedStopIndex
                          ? "border-amber-400/50 bg-amber-400/18 text-amber-100 font-semibold"
                          : "border-white/10 bg-[#10131a] text-zinc-400 hover:text-zinc-100",
                      )}
                    >
                      #{idx + 1} {s.rotorOrder.join("·")} {s.positions.join("")}
                    </button>
                  ))}
                </div>
              )}

              {/* Recovered Key Plate + Deduced Steckerbrett */}
              <div className="grid gap-3 md:grid-cols-[auto_1fr]">
                <div className="instrument-bay flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 font-mono text-xs">
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                      Wheels
                    </div>
                    <div className="font-bold text-amber-200">
                      {activeStop.rotorOrder.join(" · ")}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                      Start Key
                    </div>
                    <div className="font-bold text-emerald-300">
                      {activeStop.positions.join("")}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                      Reflector
                    </div>
                    <div className="font-bold text-zinc-200">
                      UKW-{activeStop.reflector}
                    </div>
                  </div>
                  <div className="h-6 w-px bg-white/10" />
                  <div>
                    <div className="text-[9px] uppercase tracking-wider text-zinc-500">
                      Offset
                    </div>
                    <div className="font-bold text-zinc-300">
                      +{activeStop.cribAlphaOffset}
                    </div>
                  </div>
                </div>

                <div className="instrument-bay flex flex-wrap items-center gap-1.5 rounded-xl px-4 py-3">
                  <span className="mr-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    <Cpu className="h-3 w-3 text-amber-400" />
                    Deduced Plugs ({activeStop.cableCount} cables ·{" "}
                    {activeStop.deducedLetterCount}/26 letters fixed):
                  </span>
                  {plugboardPairs(activeStop.plugboardSwaps).length === 0 ? (
                    <span className="font-mono text-xs text-zinc-500">
                      None required
                    </span>
                  ) : (
                    plugboardPairs(activeStop.plugboardSwaps).map(([a, b]) => (
                      <span
                        key={`${a}${b}`}
                        className="rounded border border-amber-400/35 bg-amber-400/12 px-2 py-0.5 font-mono text-xs font-semibold text-amber-200"
                      >
                        {a}↔{b}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Multi-Row Solari Split-Flap Decoded Board with Crib Highlighted on Flaps! */}
              <SplitFlapDisplay
                text={activeStop.decodedMessage}
                columns={24}
                maxRows={5}
                size="md"
                highlightPhrase={crib}
                staggerMs={10}
                sound
                label="Decoded Intercept · Solari Board (Crib Illuminated)"
                meta={`Score ${activeStop.score.toFixed(0)}`}
              />

              <div className="instrument-bay rounded-xl px-4 py-3">
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                  Full Plaintext Transcript
                </div>
                <HighlightedText text={activeStop.decodedMessage} crib={crib} />
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {/* Legacy Brute-Force Result Card */}
      {mode === "legacy" && legacyResult && (
        <Card
          className={cn(
            legacyResult.bombeResultStatus === "SUCCESS" &&
              "border-emerald-400/30",
            legacyResult.bombeResultStatus === "FAILURE" && "border-red-500/30",
          )}
        >
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {legacyResult.bombeResultStatus === "SUCCESS" && (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              )}
              {legacyResult.bombeResultStatus === "FAILURE" && (
                <XCircle className="h-5 w-5 text-red-400" />
              )}
              {legacyResult.bombeResultStatus === "INTERRUPTED" && (
                <PauseCircle className="h-5 w-5 text-amber-300" />
              )}
              <div>
                <CardTitle>
                  {legacyResult.bombeResultStatus === "SUCCESS"
                    ? `Legacy Crib Hit #${legacyResult.matchIndex}`
                    : legacyResult.bombeResultStatus === "INTERRUPTED"
                      ? "Legacy Sweep Interrupted"
                      : "Keyspace Exhausted"}
                </CardTitle>
                <CardDescription>
                  {formatNumber(legacyResult.numberOfAttempts)} attempts ·{" "}
                  {formatDuration(legacyResult.elapsedMs)}
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {canContinueLegacy && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => runLegacy(resumeCursor)}
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Next Match
                </Button>
              )}
              {legacyResult.bombeResultStatus === "SUCCESS" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openLegacyInEnigma(legacyResult)}
                >
                  Open in Enigma
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </CardHeader>

          {legacyResult.bombeResultStatus === "SUCCESS" && (
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <span className="rounded border border-amber-400/35 bg-amber-400/12 px-2.5 py-1 font-bold text-amber-200">
                  Rotors: {legacyResult.settings.rotor1Position}
                  {legacyResult.settings.rotor2Position}
                  {legacyResult.settings.rotor3Position}
                </span>
                {plugboardPairs(legacyResult.settings.plugboardSwaps).map(
                  ([a, b]) => (
                    <span
                      key={`${a}${b}`}
                      className="rounded border border-sky-400/35 bg-sky-400/10 px-2.5 py-1 font-semibold text-sky-200"
                    >
                      {a}↔{b}
                    </span>
                  ),
                )}
              </div>

              <SplitFlapDisplay
                text={legacyResult.decodedMessage}
                columns={24}
                maxRows={5}
                size="md"
                highlightPhrase={crib}
                staggerMs={10}
                sound
                label="Decoded Legacy Message"
              />

              <div className="instrument-bay rounded-xl px-4 py-3">
                <HighlightedText
                  text={legacyResult.decodedMessage}
                  crib={crib}
                />
              </div>
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="instrument-bay rounded-lg px-3 py-2.5">
      <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-zinc-500">
        {label}
      </div>
      <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#ece8df]">
        {value}
      </div>
    </div>
  );
}
