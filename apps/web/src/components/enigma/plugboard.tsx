"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ALPHABET,
  normalizePlugboard,
  plugboardPairs,
  type PlugboardMap,
} from "@restless/enigma";
import { Shuffle, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { playCablePlug } from "@/lib/sound";

interface PlugboardProps {
  value: PlugboardMap;
  onChange: (map: PlugboardMap) => void;
  maxCables?: number;
}

/** 10 distinct vintage cloth-insulated wire hues */
const CABLE_COLORS = [
  "#f5a623", // brass amber
  "#38bdf8", // slate cyan
  "#34d399", // radar emerald
  "#f87171", // signal vermilion
  "#fb923c", // copper orange
  "#e2e8f0", // silk ivory
  "#c084fc", // oxide violet
  "#facc15", // ochre gold
  "#2dd4bf", // verdigris teal
  "#f472b6", // crimson rose
];

function cablePath(
  fromIdx: number,
  toIdx: number,
  width: number,
  height: number,
  cableIndex: number,
): { d: string; fx: number; fy: number; tx: number; ty: number } {
  const colW = width / 13;
  const rowH = height / 2;
  const fx = (fromIdx % 13) * colW + colW / 2;
  const fy = Math.floor(fromIdx / 13) * rowH + rowH / 2;
  const tx = (toIdx % 13) * colW + colW / 2;
  const ty = Math.floor(toIdx / 13) * rowH + rowH / 2;

  // Realistic staggered sag so overlapping cables stay legible
  const dist = Math.hypot(tx - fx, ty - fy);
  const sag = Math.min(44, 14 + dist * 0.08) + (cableIndex % 3) * 5;
  const sameRow = Math.floor(fromIdx / 13) === Math.floor(toIdx / 13);
  const direction = sameRow && Math.floor(fromIdx / 13) === 0 ? -1 : 1;
  const midY = (fy + ty) / 2 + direction * sag;
  return {
    d: `M ${fx} ${fy} Q ${(fx + tx) / 2} ${midY} ${tx} ${ty}`,
    fx,
    fy,
    tx,
    ty,
  };
}

export function Plugboard({ value, onChange, maxCables = 10 }: PlugboardProps) {
  const [pending, setPending] = useState<string | null>(null);

  const pairs = useMemo(() => plugboardPairs(value), [value]);

  const colorByLetter = useMemo(() => {
    const map = new Map<string, string>();
    pairs.forEach(([a, b], idx) => {
      const color = CABLE_COLORS[idx % CABLE_COLORS.length]!;
      map.set(a, color);
      map.set(b, color);
    });
    return map;
  }, [pairs]);

  const used = useMemo(() => new Set(Object.keys(value)), [value]);

  const removePair = (a: string, b: string) => {
    const next = { ...value };
    delete next[a];
    delete next[b];
    playCablePlug();
    onChange(normalizePlugboard(next));
  };

  const toggle = (letter: string) => {
    if (used.has(letter) && !pending) {
      const partner = value[letter];
      if (!partner) return;
      removePair(letter, partner);
      return;
    }

    if (!pending) {
      setPending(letter);
      return;
    }

    if (pending === letter) {
      setPending(null);
      return;
    }

    if (used.has(letter)) {
      setPending(letter);
      return;
    }

    const next = { ...value };
    if (pairs.length >= maxCables && pairs.length > 0) {
      const [oldA, oldB] = pairs[0]!;
      delete next[oldA];
      delete next[oldB];
    }
    next[pending] = letter;
    next[letter] = pending;
    playCablePlug();
    onChange(normalizePlugboard(next));
    setPending(null);
  };

  const randomizeCables = () => {
    const letters = ALPHABET.split("");
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j]!, letters[i]!];
    }
    const count = Math.min(maxCables, 10);
    const next: PlugboardMap = {};
    for (let i = 0; i < count; i++) {
      const a = letters[i * 2]!;
      const b = letters[i * 2 + 1]!;
      next[a] = b;
      next[b] = a;
    }
    setPending(null);
    playCablePlug();
    onChange(normalizePlugboard(next));
  };

  const clearAll = () => {
    setPending(null);
    playCablePlug();
    onChange({});
  };

  const width = 650;
  const height = 112;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
            Steckerbrett · Plugboard ({pairs.length}/{maxCables})
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            {pending
              ? `Patching from [${pending}] — select second socket`
              : "Click two sockets to wire a cable, or click a patched socket to unplug."}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={randomizeCables}
            className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#12151c] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-300 transition hover:border-white/25 hover:bg-[#1a1f29] cursor-pointer"
          >
            <Shuffle className="h-3 w-3" />
            Patch {maxCables}
          </button>
          {pairs.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#12151c] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400 transition hover:border-red-400/35 hover:text-red-300 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Patchbay housing — SVG sits INSIDE the padded wrapper so coordinates match socket centers */}
      <div className="instrument-bay rounded-xl p-3 sm:p-4">
        <div className="relative">
          <div className="relative z-10 grid grid-cols-13 gap-1 sm:gap-1.5">
            {ALPHABET.split("").map((letter) => {
              const isUsed = used.has(letter);
              const isPending = pending === letter;
              const cableColor = colorByLetter.get(letter);

              return (
                <button
                  key={letter}
                  type="button"
                  onClick={() => toggle(letter)}
                  style={
                    isUsed && !isPending && cableColor
                      ? {
                          borderColor: `${cableColor}88`,
                          backgroundColor: `${cableColor}1a`,
                          color: cableColor,
                        }
                      : undefined
                  }
                  className={cn(
                    "relative aspect-square rounded-md border font-mono text-[11px] font-semibold transition-all duration-150 cursor-pointer sm:text-xs",
                    isPending &&
                      "border-amber-300 bg-amber-400/25 text-amber-50 shadow-[0_0_16px_rgba(245,166,35,0.45)] scale-105 z-20",
                    !isUsed &&
                      !isPending &&
                      "border-white/10 bg-[#12151c] text-zinc-400 hover:border-white/25 hover:bg-[#1a1f29] hover:text-zinc-100",
                  )}
                >
                  <span>{letter}</span>
                  {/* Brass socket dot */}
                  <span
                    className="pointer-events-none absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full"
                    style={{
                      backgroundColor: isPending
                        ? "#fbbf24"
                        : isUsed && cableColor
                          ? cableColor
                          : "rgba(255,255,255,0.12)",
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Braided SVG cables aligned directly over the socket grid */}
          <svg
            className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
          >
            <AnimatePresence initial={false}>
              {pairs.map(([a, b], idx) => {
                const fi = ALPHABET.indexOf(a);
                const ti = ALPHABET.indexOf(b);
                if (fi < 0 || ti < 0) return null;
                const { d, fx, fy, tx, ty } = cablePath(fi, ti, width, height, idx);
                const color = CABLE_COLORS[idx % CABLE_COLORS.length]!;
                return (
                  <motion.g
                    key={`${a}${b}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <motion.path
                      d={d}
                      fill="none"
                      stroke="#000000"
                      strokeOpacity="0.7"
                      strokeWidth="4.6"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      exit={{ pathLength: 0 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    />
                    <motion.path
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeOpacity="0.92"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      exit={{ pathLength: 0 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    />
                    <circle cx={fx} cy={fy} r="3.4" fill={color} />
                    <circle cx={tx} cy={ty} r="3.4" fill={color} />
                  </motion.g>
                );
              })}
            </AnimatePresence>
          </svg>
        </div>
      </div>

      {/* Patched cable chip strip */}
      <div className="flex min-h-[28px] flex-wrap items-center gap-1.5">
        {pairs.length === 0 ? (
          <span className="font-mono text-[11px] text-zinc-600">
            No cables patched (unsteckered direct entry)
          </span>
        ) : (
          pairs.map(([a, b], idx) => {
            const color = CABLE_COLORS[idx % CABLE_COLORS.length]!;
            return (
              <button
                key={`${a}-${b}`}
                type="button"
                onClick={() => removePair(a, b)}
                title={`Unplug ${a}↔${b}`}
                style={{
                  borderColor: `${color}55`,
                  backgroundColor: `${color}14`,
                  color,
                }}
                className="inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold transition hover:brightness-125 cursor-pointer"
              >
                <span>
                  {a}↔{b}
                </span>
                <X className="h-3 w-3 opacity-70" />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
