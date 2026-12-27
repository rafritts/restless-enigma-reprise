"use client";

import { useEffect, useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  ALPHABET,
  HISTORICAL_ROTOR_IDS,
  type HistoricalRotorId,
} from "@restless/enigma";
import { cn } from "@/lib/utils";
import { playRotorTick } from "@/lib/sound";

interface RotorDialProps {
  /** Slot label, e.g., "LEFT · SLOW" */
  slotLabel: string;
  /** Start letter A–Z */
  value: string;
  onChange: (letter: string) => void;
  /** Optional current live stepped letter after encrypting N characters */
  livePosition?: string;
  /** Optional turnover notch letter (highlights when dial sits on notch) */
  notch?: string;
  /** Optional historical rotor wheel selector (I–V) */
  rotorId?: HistoricalRotorId;
  onRotorIdChange?: (id: HistoricalRotorId) => void;
  /** Optional Ringstellung A–Z */
  ring?: string;
  onRingChange?: (ring: string) => void;
  className?: string;
}

const STEP_DEG = 360 / 26;

export function RotorDial({
  slotLabel,
  value,
  onChange,
  livePosition,
  notch,
  rotorId,
  onRotorIdChange,
  ring,
  onRingChange,
  className,
}: RotorDialProps) {
  const letter = (value || "A").toUpperCase();
  const index = Math.max(0, ALPHABET.indexOf(letter));

  // Track cumulative angle so Z <-> A ticks smoothly across 0 instead of whipping 346 deg backwards
  const prevIndexRef = useRef(index);
  const angleRef = useRef(-index * STEP_DEG);
  const rotation = useMotionValue(angleRef.current);
  const spring = useSpring(rotation, { stiffness: 210, damping: 24, mass: 0.7 });
  const counter = useTransform(spring, (r) => -r);
  const dragStartIndexRef = useRef(index);
  const dragStartAngleRef = useRef(angleRef.current);

  useEffect(() => {
    let diff = index - prevIndexRef.current;
    if (diff > 13) diff -= 26;
    if (diff < -13) diff += 26;
    angleRef.current -= diff * STEP_DEG;
    prevIndexRef.current = index;
    rotation.set(angleRef.current);
  }, [index, rotation]);

  const step = (delta: number) => {
    const next = (index + delta + 26) % 26;
    playRotorTick();
    onChange(ALPHABET[next]!);
  };

  const stepRing = (delta: number) => {
    if (!ring || !onRingChange) return;
    const ri = Math.max(0, ALPHABET.indexOf(ring.toUpperCase()));
    const next = (ri + delta + 26) % 26;
    playRotorTick();
    onRingChange(ALPHABET[next]!);
  };

  const atNotch = notch && (livePosition ?? letter) === notch;
  const displayLive = livePosition && livePosition !== letter;

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2.5 rounded-xl border border-white/[0.07] bg-[#0a0c10] p-3.5",
        className,
      )}
    >
      {/* Top slot engraving + wheel selector */}
      <div className="flex w-full items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">
          {slotLabel}
        </span>
        {notch && (
          <span
            title={`Turnover notch at ${notch}`}
            className={cn(
              "rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider transition-colors",
              atNotch
                ? "border-amber-400/50 bg-amber-400/20 text-amber-200"
                : "border-white/[0.08] bg-white/[0.02] text-zinc-500",
            )}
          >
            N:{notch}
          </span>
        )}
      </div>

      {/* Historical rotor wheel dropdown */}
      {rotorId && onRotorIdChange && (
        <div className="flex w-full items-center justify-center gap-1">
          {HISTORICAL_ROTOR_IDS.map((id) => {
            const active = id === rotorId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (!active) {
                    playRotorTick();
                    onRotorIdChange(id);
                  }
                }}
                className={cn(
                  "flex-1 rounded border py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-amber-400/45 bg-amber-400/15 text-amber-200"
                    : "border-white/[0.07] bg-[#0f1218] text-zinc-500 hover:border-white/20 hover:text-zinc-300",
                )}
              >
                {id}
              </button>
            );
          })}
        </div>
      )}

      {/* Rotary drum */}
      <div className="relative my-1">
        <div className="relative h-32 w-32 rounded-full border border-white/10 bg-gradient-to-b from-[#232732] via-[#13161d] to-[#090b0e] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_14px_30px_-14px_rgba(0,0,0,0.9)]">
          {/* Machined 26-tick azimuth ring */}
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 128 128">
            {ALPHABET.split("").map((ch, i) => {
              const a = (i / 26) * Math.PI * 2 - Math.PI / 2;
              const isNotch = ch === notch;
              const x1 = 64 + Math.cos(a) * 51;
              const y1 = 64 + Math.sin(a) * 51;
              const x2 = 64 + Math.cos(a) * (isNotch ? 59 : i % 2 === 0 ? 57 : 55);
              const y2 = 64 + Math.sin(a) * (isNotch ? 59 : i % 2 === 0 ? 57 : 55);
              return (
                <line
                  key={ch}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isNotch ? "#f5a623" : "rgba(255,255,255,0.16)"}
                  strokeWidth={isNotch ? 2 : i % 2 === 0 ? 1.4 : 0.9}
                />
              );
            })}
          </svg>

          {/* Draggable inner bakelite wheel */}
          <motion.div
            className="absolute inset-3 cursor-grab active:cursor-grabbing rounded-full border border-white/[0.07] bg-[radial-gradient(circle_at_30%_25%,#323744,#151820_58%,#090b0f)]"
            style={{ rotate: spring }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0}
            dragMomentum={false}
            onDragStart={() => {
              dragStartIndexRef.current = index;
              dragStartAngleRef.current = angleRef.current;
            }}
            onDrag={(_, info) => {
              const delta = Math.round(-info.offset.x / 12);
              rotation.set(dragStartAngleRef.current - delta * STEP_DEG);
            }}
            onDragEnd={(_, info) => {
              const delta = Math.round(-info.offset.x / 12);
              if (delta !== 0) {
                const next = (((dragStartIndexRef.current + delta) % 26) + 26) % 26;
                playRotorTick();
                onChange(ALPHABET[next]!);
              } else {
                rotation.set(angleRef.current);
              }
            }}
          >
            {/* Stationary illuminated window inside wheel */}
            <div className="absolute inset-0 flex items-center justify-center">
              <motion.div style={{ rotate: counter }}>
                <div className="flex h-12 w-12 flex-col items-center justify-center rounded-lg border border-amber-400/35 bg-[#07080b] shadow-[inset_0_2px_6px_rgba(0,0,0,0.9),0_0_18px_rgba(245,166,35,0.16)]">
                  <span className="font-mono text-2xl font-bold leading-none text-amber-200">
                    {letter}
                  </span>
                  <span className="mt-0.5 font-mono text-[9px] leading-none text-zinc-500">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
              </motion.div>
            </div>

            {/* Brass index pip */}
            <div className="absolute left-1/2 top-1.5 h-2 w-2 -translate-x-1/2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(245,166,35,0.9)]" />
          </motion.div>
        </div>
      </div>

      {/* Start-key steppers */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => step(-1)}
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#12151c] font-mono text-sm text-zinc-300 transition hover:border-white/25 hover:bg-[#1a1f29] cursor-pointer"
          aria-label={`Decrement ${slotLabel}`}
        >
          −
        </button>
        <div className="flex min-w-[3.5rem] flex-col items-center">
          <span className="font-mono text-xs font-semibold text-[#ece8df]">
            {letter}
          </span>
          {displayLive ? (
            <span className="font-mono text-[9px] text-emerald-400">
              NOW {livePosition}
            </span>
          ) : (
            <span className="font-mono text-[9px] text-zinc-600">START</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => step(1)}
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#12151c] font-mono text-sm text-zinc-300 transition hover:border-white/25 hover:bg-[#1a1f29] cursor-pointer"
          aria-label={`Increment ${slotLabel}`}
        >
          +
        </button>
      </div>

      {/* Optional Ringstellung micro-control */}
      {ring && onRingChange && (
        <div className="flex w-full items-center justify-between border-t border-white/[0.06] pt-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">
            Ring
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepRing(-1)}
              className="flex h-5 w-5 items-center justify-center rounded border border-white/10 bg-[#12151c] font-mono text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
              aria-label={`Decrement ${slotLabel} ring`}
            >
              −
            </button>
            <span className="w-6 text-center font-mono text-[11px] text-zinc-300">
              {ring}
            </span>
            <button
              type="button"
              onClick={() => stepRing(1)}
              className="flex h-5 w-5 items-center justify-center rounded border border-white/10 bg-[#12151c] font-mono text-[11px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
              aria-label={`Increment ${slotLabel} ring`}
            >
              +
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
