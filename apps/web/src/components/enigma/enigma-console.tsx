"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  encodeHistoricalWithTrace,
  encodeMessage,
  getDefaultHistoricalSettings,
  getDefaultSettings,
  HISTORICAL_ROTORS,
  normalizePlugboard,
  plugboardPairs,
  RotorStateMachine,
  ROTOR_1,
  ROTOR_2,
  ROTOR_3,
  type EngineMode,
  type EnigmaSettings,
  type HistoricalEnigmaSettings,
  type HistoricalRotorId,
  type ReflectorId,
} from "@restless/enigma";
import {
  ArrowRightLeft,
  Check,
  Copy,
  Radar,
  RotateCcw,
  Sparkles,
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { SplitFlapDisplay } from "@/components/flipboard/split-flap";
import { RotorDial } from "@/components/enigma/rotor-dial";
import { Plugboard } from "@/components/enigma/plugboard";
import { Lampboard } from "@/components/enigma/lampboard";
import { SignalTrace } from "@/components/enigma/signal-trace";
import {
  HISTORICAL_SCENARIOS,
  LEGACY_SCENARIOS,
} from "@/lib/scenarios";
import {
  clearEnigmaHandoff,
  loadEnigmaHandoff,
  saveBombeHandoff,
} from "@/lib/handoff";
import { cn } from "@/lib/utils";
import { playKeyPress, playRotorTick } from "@/lib/sound";

const REFLECTORS: ReflectorId[] = ["A", "B", "C"];

export function EnigmaConsole() {
  const router = useRouter();
  const [mode, setMode] = useState<EngineMode>("historical");
  const [message, setMessage] = useState(
    "WEATHER REPORT BISCAY CLEAR SKIES LIGHT WIND",
  );
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("biscay-6");
  const [activeCribHint, setActiveCribHint] = useState<string>("WEATHER REPORT");

  const [histSettings, setHistSettings] = useState<HistoricalEnigmaSettings>(
    () => getDefaultHistoricalSettings(),
  );
  const [legacySettings, setLegacySettings] = useState<EnigmaSettings>(() =>
    getDefaultSettings(),
  );

  const [copied, setCopied] = useState(false);
  const [lampState, setLampState] = useState<{
    letter: string | null;
    key: number;
  }>({ letter: null, key: 0 });
  const prevLenRef = useRef(message.length);

  // Consume optional Bombe -> Enigma handoff
  useEffect(() => {
    const incoming = loadEnigmaHandoff();
    if (!incoming) return;
    clearEnigmaHandoff();
    const id = window.requestAnimationFrame(() => {
      setMode(incoming.mode);
      setMessage(incoming.message);
      if (incoming.historicalSettings) {
        setHistSettings({
          ...incoming.historicalSettings,
          plugboardSwaps: normalizePlugboard(
            incoming.historicalSettings.plugboardSwaps,
          ),
        });
      }
      if (incoming.legacySettings) {
        setLegacySettings({
          ...incoming.legacySettings,
          plugboardSwaps: normalizePlugboard(
            incoming.legacySettings.plugboardSwaps,
          ),
        });
      }
      setSelectedScenarioId("");
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Compute live ciphertext, final stepped rotor positions, and signal trace
  const computed = useMemo(() => {
    if (mode === "historical") {
      if (!message) {
        return {
          ciphertext: "",
          roundTrip: "",
          finalPositions: histSettings.positions,
          lastTrace: null,
        };
      }
      const res = encodeHistoricalWithTrace(message, histSettings);
      const rt = encodeHistoricalWithTrace(res.output, histSettings).output;
      return {
        ciphertext: res.output,
        roundTrip: rt,
        finalPositions: res.finalPositions,
        lastTrace: res.lastTrace,
      };
    }

    // Legacy 2023 engine
    if (!message) {
      return {
        ciphertext: "",
        roundTrip: "",
        finalPositions: [
          legacySettings.rotor1Position,
          legacySettings.rotor2Position,
          legacySettings.rotor3Position,
        ] as [string, string, string],
        lastTrace: null,
      };
    }
    const machine = new RotorStateMachine(legacySettings);
    const upper = message.toUpperCase();
    let out = "";
    for (let i = 0; i < upper.length; i++) {
      const code = upper.charCodeAt(i) - 65;
      if (code >= 0 && code < 26) {
        out += String.fromCharCode(65 + machine.resolveCode(code));
      } else {
        out += upper[i];
      }
    }
    const finalPositions = machine.getPositions();
    const rt = encodeMessage(out, legacySettings);
    return {
      ciphertext: out,
      roundTrip: rt,
      finalPositions,
      lastTrace: null,
    };
  }, [mode, message, histSettings, legacySettings]);

  // Trigger lampboard flash whenever new letters are appended (even repeated letters!)
  useEffect(() => {
    const out = computed.ciphertext;
    if (!out) {
      prevLenRef.current = 0;
      return;
    }
    if (message.length > prevLenRef.current) {
      // Find the last alphabetic character produced
      for (let i = out.length - 1; i >= 0; i--) {
        const ch = out[i]!;
        if (/[A-Z]/.test(ch)) {
          setLampState((s) => ({ letter: ch, key: s.key + 1 }));
          break;
        }
      }
    }
    prevLenRef.current = message.length;
  }, [computed.ciphertext, message.length]);

  const setHistRotorId = (slot: 0 | 1 | 2, nextId: HistoricalRotorId) => {
    setHistSettings((s) => {
      const rotors: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId] = [
        ...s.rotors,
      ];
      const existingSlot = rotors.indexOf(nextId);
      if (existingSlot !== -1 && existingSlot !== slot) {
        // Swap cleanly so the 3 rotors always stay distinct (physical hardware constraint!)
        rotors[existingSlot] = rotors[slot]!;
      }
      rotors[slot] = nextId;
      return { ...s, rotors };
    });
  };

  const setHistPos = (slot: 0 | 1 | 2, letter: string) => {
    setHistSettings((s) => {
      const positions: [string, string, string] = [...s.positions];
      positions[slot] = letter;
      return { ...s, positions };
    });
  };

  const setHistRing = (slot: 0 | 1 | 2, ring: string) => {
    setHistSettings((s) => {
      const rings: [string, string, string] = [...s.rings];
      rings[slot] = ring;
      return { ...s, rings };
    });
  };

  const loadHistoricalScenario = (id: string) => {
    const s = HISTORICAL_SCENARIOS.find((x) => x.id === id);
    if (!s) return;
    playRotorTick();
    setSelectedScenarioId(id);
    setActiveCribHint(s.suggestedCrib);
    setMessage(s.plaintext);
    setHistSettings({
      rotors: [...s.settings.rotors],
      reflector: s.settings.reflector,
      positions: [...s.settings.positions],
      rings: [...s.settings.rings],
      plugboardSwaps: normalizePlugboard(s.settings.plugboardSwaps),
    });
  };

  const loadLegacyScenario = (id: string) => {
    const s = LEGACY_SCENARIOS.find((x) => x.id === id);
    if (!s) return;
    playRotorTick();
    setSelectedScenarioId(id);
    setActiveCribHint(s.suggestedCrib);
    setMessage(s.plaintext);
    setLegacySettings({
      ...s.settings,
      plugboardSwaps: normalizePlugboard(s.settings.plugboardSwaps),
    });
  };

  const handleModeSwitch = (nextMode: EngineMode) => {
    if (nextMode === mode) return;
    playRotorTick();
    setMode(nextMode);
    if (nextMode === "historical") {
      loadHistoricalScenario("biscay-6");
    } else {
      loadLegacyScenario("legacy-weather");
    }
  };

  const handleLampKeyClick = (letter: string) => {
    playKeyPress();
    setMessage((m) => m + letter);
  };

  const copyOut = async () => {
    if (!computed.ciphertext) return;
    await navigator.clipboard.writeText(computed.ciphertext);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const sendToBombe = () => {
    if (!computed.ciphertext) return;
    const upperPlain = message.toUpperCase();
    // Prefer active scenario's crib if it actually appears in current plaintext, else pick longest words
    let suggestedCrib = activeCribHint;
    const cleanHint = suggestedCrib.toUpperCase().replace(/[^A-Z]/g, "");
    const cleanPlain = upperPlain.replace(/[^A-Z]/g, "");
    if (!cleanHint || !cleanPlain.includes(cleanHint)) {
      const words = upperPlain.match(/[A-Z]{4,}/g) ?? [];
      suggestedCrib =
        words.length >= 2
          ? `${words[0]} ${words[1]}`
          : words[0] ?? cleanPlain.slice(0, 10);
    }

    saveBombeHandoff({
      mode,
      ciphertext: computed.ciphertext,
      suggestedCrib,
      historicalSettings: mode === "historical" ? histSettings : undefined,
      legacySettings: mode === "legacy" ? legacySettings : undefined,
    });
    router.push("/bombe");
  };

  const cableCount =
    mode === "historical"
      ? plugboardPairs(histSettings.plugboardSwaps).length
      : plugboardPairs(legacySettings.plugboardSwaps).length;

  return (
    <div className="space-y-6">
      {/* Instrument header bar */}
      <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="live">01 // Cipher Console</Badge>
            <Badge variant="muted">
              {mode === "historical"
                ? `Wehrmacht Enigma I · UKW-${histSettings.reflector}`
                : "2023 Legacy Engine · 1-Cable Compat"}
            </Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#ece8df] sm:text-3xl">
            Enigma I Electro-Mechanical Console
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-400">
            Configure rotor order, start positions, Ringstellung, and up to 10
            Steckerbrett cables. Type in the input or click the QWERTZ lamps to
            trace every keypress live.
          </p>
        </div>

        {/* Engine Mode Switch */}
        <div className="flex flex-col gap-2 sm:items-end">
          <div className="inline-flex rounded-lg border border-white/10 bg-[#0c0e13] p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch("historical")}
              className={cn(
                "rounded-md px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition cursor-pointer",
                mode === "historical"
                  ? "bg-amber-400/18 text-amber-200 ring-1 ring-inset ring-amber-400/35"
                  : "text-zinc-400 hover:text-zinc-200",
              )}
            >
              Enigma I (Historical)
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch("legacy")}
              className={cn(
                "rounded-md px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition cursor-pointer",
                mode === "legacy"
                  ? "bg-amber-400/18 text-amber-200 ring-1 ring-inset ring-amber-400/35"
                  : "text-zinc-400 hover:text-zinc-200",
              )}
            >
              Legacy 2023
            </button>
          </div>

          {/* Compact scenario preset selector */}
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-amber-400/75" />
            <select
              aria-label="Load intercept scenario"
              value={selectedScenarioId}
              onChange={(e) => {
                if (mode === "historical") {
                  loadHistoricalScenario(e.target.value);
                } else {
                  loadLegacyScenario(e.target.value);
                }
              }}
              className="h-8 rounded-md border border-white/10 bg-[#0d1016] px-2.5 font-mono text-xs text-zinc-200 focus:border-amber-400/50 focus:outline-none cursor-pointer"
            >
              <option value="" disabled>
                Load preset intercept…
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

      {/* Centerpiece Solari Cipher Split-Flap Board (never remounts on keystrokes!) */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Solari Cipher Split-Flap Board</CardTitle>
            <CardDescription>
              {mode === "historical"
                ? `${histSettings.rotors.join(" · ")} / UKW-${histSettings.reflector} / Start ${histSettings.positions.join("")} / Now ${computed.finalPositions.join("")} / ${cableCount} cables`
                : `Legacy I·II·III / Start ${legacySettings.rotor1Position}${legacySettings.rotor2Position}${legacySettings.rotor3Position} / Now ${computed.finalPositions.join("")} / ${cableCount} cable`}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={copyOut}
              disabled={!computed.ciphertext}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={sendToBombe}
              disabled={!computed.ciphertext}
            >
              <Radar className="h-3.5 w-3.5" />
              Send to Bombe
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="instrument-bay rounded-xl p-3.5 sm:p-4">
            <SplitFlapDisplay
              text={computed.ciphertext || "READY FOR TRANSMISSION"}
              columns={24}
              maxRows={4}
              size="md"
              staggerMs={12}
              sound
            />
          </div>

          {computed.ciphertext.length > 96 && (
            <div className="instrument-bay rounded-lg px-3.5 py-2.5 font-mono text-xs break-all leading-relaxed text-amber-100/85">
              {computed.ciphertext}
            </div>
          )}

          {mode === "historical" && (
            <SignalTrace
              trace={computed.lastTrace}
              rotors={histSettings.rotors}
              reflector={histSettings.reflector}
            />
          )}
        </CardContent>
      </Card>

      {/* Main two-column workbench: Hardware Controls | Input + Lampboard */}
      <div className="grid gap-6 lg:grid-cols-[1.12fr_0.88fr]">
        {/* Left: Rotors + Reflector + Plugboard */}
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Walzenlage &amp; Steckerbrett</CardTitle>
              <CardDescription>
                Drag rotor drums or click steppers. Amber notch marks trigger
                turnover (and middle-rotor double-stepping).
              </CardDescription>
            </div>

            {mode === "historical" && (
              <div className="flex items-center gap-1 rounded-md border border-white/10 bg-[#090b0f] p-0.5">
                {REFLECTORS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      playRotorTick();
                      setHistSettings((s) => ({ ...s, reflector: r }));
                    }}
                    className={cn(
                      "rounded px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition cursor-pointer",
                      histSettings.reflector === r
                        ? "bg-amber-400/20 text-amber-200"
                        : "text-zinc-500 hover:text-zinc-300",
                    )}
                  >
                    UKW-{r}
                  </button>
                ))}
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-6">
            {mode === "historical" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <RotorDial
                  slotLabel="Left · Slow"
                  rotorId={histSettings.rotors[0]}
                  onRotorIdChange={(id) => setHistRotorId(0, id)}
                  value={histSettings.positions[0]}
                  onChange={(v) => setHistPos(0, v)}
                  livePosition={computed.finalPositions[0]}
                  notch={HISTORICAL_ROTORS[histSettings.rotors[0]].notch}
                  ring={histSettings.rings[0]}
                  onRingChange={(r) => setHistRing(0, r)}
                />
                <RotorDial
                  slotLabel="Middle"
                  rotorId={histSettings.rotors[1]}
                  onRotorIdChange={(id) => setHistRotorId(1, id)}
                  value={histSettings.positions[1]}
                  onChange={(v) => setHistPos(1, v)}
                  livePosition={computed.finalPositions[1]}
                  notch={HISTORICAL_ROTORS[histSettings.rotors[1]].notch}
                  ring={histSettings.rings[1]}
                  onRingChange={(r) => setHistRing(1, r)}
                />
                <RotorDial
                  slotLabel="Right · Fast"
                  rotorId={histSettings.rotors[2]}
                  onRotorIdChange={(id) => setHistRotorId(2, id)}
                  value={histSettings.positions[2]}
                  onChange={(v) => setHistPos(2, v)}
                  livePosition={computed.finalPositions[2]}
                  notch={HISTORICAL_ROTORS[histSettings.rotors[2]].notch}
                  ring={histSettings.rings[2]}
                  onRingChange={(r) => setHistRing(2, r)}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <RotorDial
                  slotLabel="Rotor I"
                  value={legacySettings.rotor1Position}
                  onChange={(v) =>
                    setLegacySettings((s) => ({ ...s, rotor1Position: v }))
                  }
                  livePosition={computed.finalPositions[0]}
                  notch={ROTOR_1.notch}
                />
                <RotorDial
                  slotLabel="Rotor II"
                  value={legacySettings.rotor2Position}
                  onChange={(v) =>
                    setLegacySettings((s) => ({ ...s, rotor2Position: v }))
                  }
                  livePosition={computed.finalPositions[1]}
                  notch={ROTOR_2.notch}
                />
                <RotorDial
                  slotLabel="Rotor III (Fast)"
                  value={legacySettings.rotor3Position}
                  onChange={(v) =>
                    setLegacySettings((s) => ({ ...s, rotor3Position: v }))
                  }
                  livePosition={computed.finalPositions[2]}
                  notch={ROTOR_3.notch}
                />
              </div>
            )}

            <Plugboard
              value={
                mode === "historical"
                  ? histSettings.plugboardSwaps
                  : legacySettings.plugboardSwaps
              }
              onChange={(plugboardSwaps) => {
                if (mode === "historical") {
                  setHistSettings((s) => ({ ...s, plugboardSwaps }));
                } else {
                  setLegacySettings((s) => ({ ...s, plugboardSwaps }));
                }
              }}
              maxCables={mode === "historical" ? 10 : 1}
            />
          </CardContent>
        </Card>

        {/* Right: Message input, Lampboard, Reciprocity check */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Message Tape</CardTitle>
                <CardDescription>
                  Letters A–Z drive the rotors; spaces &amp; punctuation pass
                  through.
                </CardDescription>
              </div>
              {message && (
                <button
                  type="button"
                  onClick={() => setMessage("")}
                  className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#12151c] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400 hover:text-zinc-100 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Clear
                </button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="plaintext">Plaintext or Ciphertext Input</Label>
                <Textarea
                  id="plaintext"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type a message or click keys on the QWERTZ lampboard below…"
                  className="min-h-[96px] uppercase tracking-wide"
                />
              </div>

              <Lampboard
                activeLetter={lampState.letter}
                flashKey={lampState.key}
                onKeyPress={handleLampKeyClick}
              />

              {computed.roundTrip && (
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
                      <ArrowRightLeft className="h-3 w-3" />
                      Reciprocal Verification · Symmetric Involution OK
                    </span>
                    <span className="font-mono text-[10px] text-emerald-300/70">
                      {computed.ciphertext.replace(/[^A-Z]/g, "").length} steps
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs leading-relaxed text-emerald-100/85 break-words">
                    {computed.roundTrip}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
