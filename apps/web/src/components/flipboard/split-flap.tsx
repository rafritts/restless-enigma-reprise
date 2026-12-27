"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { playFlapClack } from "@/lib/sound";

function subscribeMobile(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(max-width: 639px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getIsMobile(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 639px)").matches;
}

const FLAP_SUPPORTED = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,!?'-:/↔·";

const SIZE_MAX_WIDTH: Record<"sm" | "md" | "lg" | "xl", string> = {
  sm: "1.6rem",
  md: "2.25rem",
  lg: "2.85rem",
  xl: "3.5rem",
};

function normalizeChar(ch: string): string {
  if (!ch || ch === " ") return " ";
  const upper = ch.toUpperCase();
  return FLAP_SUPPORTED.includes(upper) ? upper : "·";
}

/**
 * Full-cell glyph positioned for top/bottom half clipping.
 * Scales smoothly with container-query cqmin so letters fill each Solari plate.
 */
function FlapGlyph({
  char,
  className,
  tone,
}: {
  char: string;
  className?: string;
  tone: "default" | "highlight" | "emerald";
}) {
  const show = char === " " ? "\u00A0" : char;
  const textTone =
    tone === "highlight"
      ? "text-[#140e04] font-bold"
      : tone === "emerald"
        ? "text-emerald-200"
        : "text-[#f2ede2]";

  return (
    <div
      className={cn(
        "flex h-[200%] w-full items-center justify-center",
        className,
      )}
    >
      <span
        className={cn("block leading-none", textTone)}
        style={{ fontSize: "76cqmin" }}
      >
        {show}
      </span>
    </div>
  );
}

interface SplitFlapCellProps {
  value: string;
  delayMs?: number;
  size?: "sm" | "md" | "lg" | "xl";
  tone?: "default" | "highlight" | "emerald";
  rapid?: boolean;
  sound?: boolean;
}

/**
 * Authentic two-phase mechanical Solari split-flap tile:
 * - Upper old plate folds downward (0deg -> -90deg)
 * - Lower new plate unfolds downward (90deg -> 0deg)
 * - In `rapid` mode (live Bombe sweeps), rapid updates commit without timer starvation.
 */
function SplitFlapCell({
  value,
  delayMs = 0,
  size = "md",
  tone = "default",
  rapid = false,
  sound = false,
}: SplitFlapCellProps) {
  const target = normalizeChar(value);
  const [display, setDisplay] = useState(target);
  const [prev, setPrev] = useState(target);
  const [flipKey, setFlipKey] = useState(0);
  const [flipping, setFlipping] = useState(false);

  const displayRef = useRef(target);
  const lastFlipAtRef = useRef(0);
  const startTimerRef = useRef<number | null>(null);
  const endTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (target === displayRef.current) return;

    const duration = rapid ? 130 : 250;

    if (rapid) {
      // In rapid Bombe mode, never starve: throttle slightly, then flip immediately
      const now = performance.now();
      if (now - lastFlipAtRef.current < 75) {
        // Queue a trailing commit if another doesn't arrive
        if (startTimerRef.current) window.clearTimeout(startTimerRef.current);
        startTimerRef.current = window.setTimeout(() => {
          if (target === displayRef.current) return;
          setPrev(displayRef.current);
          displayRef.current = target;
          setDisplay(target);
          setFlipKey((k) => k + 1);
          setFlipping(true);
          lastFlipAtRef.current = performance.now();
          if (endTimerRef.current) window.clearTimeout(endTimerRef.current);
          endTimerRef.current = window.setTimeout(() => setFlipping(false), duration);
        }, 75);
        return;
      }

      if (startTimerRef.current) window.clearTimeout(startTimerRef.current);
      setPrev(displayRef.current);
      displayRef.current = target;
      setDisplay(target);
      setFlipKey((k) => k + 1);
      setFlipping(true);
      lastFlipAtRef.current = now;
      if (endTimerRef.current) window.clearTimeout(endTimerRef.current);
      endTimerRef.current = window.setTimeout(() => setFlipping(false), duration);
      return;
    }

    // Standard cascading Solari flip
    if (startTimerRef.current) window.clearTimeout(startTimerRef.current);
    if (endTimerRef.current) window.clearTimeout(endTimerRef.current);

    startTimerRef.current = window.setTimeout(() => {
      setPrev(displayRef.current);
      displayRef.current = target;
      setDisplay(target);
      setFlipKey((k) => k + 1);
      setFlipping(true);
      if (sound) playFlapClack();
      endTimerRef.current = window.setTimeout(() => {
        setFlipping(false);
      }, duration);
    }, delayMs);

    return () => {
      if (startTimerRef.current) window.clearTimeout(startTimerRef.current);
    };
  }, [target, delayMs, rapid, sound]);

  useEffect(() => {
    return () => {
      if (startTimerRef.current) window.clearTimeout(startTimerRef.current);
      if (endTimerRef.current) window.clearTimeout(endTimerRef.current);
    };
  }, []);

  const halfMs = rapid ? 65 : 125;

  const topBg =
    tone === "highlight"
      ? "bg-gradient-to-b from-amber-300 to-amber-400"
      : tone === "emerald"
        ? "bg-gradient-to-b from-emerald-950/90 to-[#0d221b]"
        : "bg-gradient-to-b from-[#1e222b] to-[#15181f]";

  const botBg =
    tone === "highlight"
      ? "bg-gradient-to-b from-amber-400 to-amber-500"
      : tone === "emerald"
        ? "bg-gradient-to-b from-[#0b1c17] to-[#081511]"
        : "bg-gradient-to-b from-[#12151b] to-[#0b0d11]";

  const frameBorder =
    tone === "highlight"
      ? "border-amber-300/70 shadow-[0_0_16px_rgba(245,166,35,0.28)]"
      : tone === "emerald"
        ? "border-emerald-400/30"
        : "border-white/[0.09]";

  return (
    <div
      className="relative min-w-0 shrink select-none font-mono font-semibold tracking-tight"
      style={{
        flex: "1 1 0%",
        maxWidth: SIZE_MAX_WIDTH[size],
        aspectRatio: "5 / 7",
        containerType: "size",
        perspective: "460px",
      }}
    >
      <div
        className={cn(
          "absolute inset-0 overflow-hidden rounded-[5px] border bg-[#0b0d11]",
          frameBorder,
        )}
      >
        {/* Static top half: NEW target character (revealed as old top folds away) */}
        <div className={cn("absolute inset-x-0 top-0 z-[1] h-1/2 overflow-hidden", topBg)}>
          <FlapGlyph char={display} tone={tone} />
        </div>

        {/* Static bottom half: OLD character during phase 1, then covered by unfolding new bottom */}
        <div className={cn("absolute inset-x-0 bottom-0 z-[1] h-1/2 overflow-hidden", botBg)}>
          <FlapGlyph char={flipping ? prev : display} className="-translate-y-1/2" tone={tone} />
        </div>

        {/* Phase 1: Upper flap of OLD character folding down (0deg -> -90deg) */}
        {flipping && (
          <div
            key={`top-${flipKey}`}
            className={cn(
              "absolute inset-x-0 top-0 z-[3] h-1/2 origin-bottom overflow-hidden rounded-t-[4px]",
              topBg,
            )}
            style={{
              transformStyle: "preserve-3d",
              backfaceVisibility: "hidden",
              animation: `solari-top-fold ${halfMs}ms cubic-bezier(0.55, 0.06, 0.68, 0.19) forwards`,
            }}
          >
            <FlapGlyph char={prev} tone={tone} />
          </div>
        )}

        {/* Phase 2: Lower flap of NEW character unfolding down (90deg -> 0deg) */}
        {flipping && (
          <div
            key={`bot-${flipKey}`}
            className={cn(
              "absolute inset-x-0 bottom-0 z-[3] h-1/2 origin-top overflow-hidden rounded-b-[4px]",
              botBg,
            )}
            style={{
              transformStyle: "preserve-3d",
              backfaceVisibility: "hidden",
              transform: "rotateX(90deg)",
              animation: `solari-bottom-unfold ${halfMs}ms cubic-bezier(0.22, 0.61, 0.36, 1) ${halfMs - 10}ms forwards`,
            }}
          >
            <FlapGlyph char={display} className="-translate-y-1/2" tone={tone} />
          </div>
        )}

        {/* Mechanical hinge split seam & side pins */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-[4] h-[1.5px] -translate-y-1/2 bg-black/85" />
        <div className="pointer-events-none absolute left-0 top-1/2 z-[5] h-[5px] w-[2px] -translate-y-1/2 rounded-r bg-zinc-500/50" />
        <div className="pointer-events-none absolute right-0 top-1/2 z-[5] h-[5px] w-[2px] -translate-y-1/2 rounded-l bg-zinc-500/50" />
        <div className="pointer-events-none absolute inset-0 z-[4] rounded-[4px] ring-1 ring-inset ring-white/[0.06]" />
      </div>
    </div>
  );
}

/** Word-aware wrap of text into fixed-column rows, preserving original string indices for highlighting. */
function layoutBoardRows(
  rawText: string,
  columns: number,
  maxRows: number,
): { char: string; sourceIndex: number }[][] {
  const upper = rawText.toUpperCase();
  const rows: { char: string; sourceIndex: number }[][] = [];

  let cursor = 0;
  while (cursor < upper.length && rows.length < maxRows) {
    // Skip leading spaces on wrapped lines
    if (rows.length > 0) {
      while (cursor < upper.length && upper[cursor] === " ") cursor++;
      if (cursor >= upper.length) break;
    }

    const remaining = upper.length - cursor;
    let sliceEnd: number;
    if (remaining <= columns) {
      sliceEnd = upper.length;
    } else {
      // Look for last space within `columns` for clean word wrapping
      const candidate = upper.slice(cursor, cursor + columns + 1);
      const lastSpace = candidate.lastIndexOf(" ");
      if (lastSpace > Math.floor(columns * 0.35)) {
        sliceEnd = cursor + lastSpace;
      } else {
        sliceEnd = cursor + columns;
      }
    }

    const row: { char: string; sourceIndex: number }[] = [];
    for (let i = cursor; i < sliceEnd; i++) {
      row.push({ char: upper[i]!, sourceIndex: i });
    }
    while (row.length < columns) {
      row.push({ char: " ", sourceIndex: -1 });
    }
    rows.push(row);
    cursor = sliceEnd;
  }

  if (rows.length === 0) {
    rows.push(
      Array.from({ length: columns }, () => ({ char: " ", sourceIndex: -1 })),
    );
  }
  return rows;
}

/** Find all character indices in `text` belonging to any occurrence of `phrase` (ignoring extra spaces if needed). */
function computeHighlightIndices(text: string, phrase?: string): Set<number> {
  const set = new Set<number>();
  if (!phrase || !text) return set;
  const upperText = text.toUpperCase();
  const upperPhrase = phrase.trim().toUpperCase();
  if (!upperPhrase) return set;

  // Direct substring match first
  let idx = upperText.indexOf(upperPhrase);
  let foundDirect = false;
  while (idx !== -1) {
    foundDirect = true;
    for (let k = 0; k < upperPhrase.length; k++) {
      if (upperText[idx + k] !== " ") set.add(idx + k);
    }
    idx = upperText.indexOf(upperPhrase, idx + 1);
  }
  if (foundDirect) return set;

  // Fallback: match ignoring spaces (e.g. 5-letter group ciphertext vs word crib)
  const alphaChars: string[] = [];
  const alphaMap: number[] = [];
  for (let i = 0; i < upperText.length; i++) {
    const c = upperText.charCodeAt(i);
    if (c >= 65 && c <= 90) {
      alphaChars.push(upperText[i]!);
      alphaMap.push(i);
    }
  }
  const alphaStr = alphaChars.join("");
  const needleAlpha = upperPhrase.replace(/[^A-Z]/g, "");
  if (!needleAlpha) return set;

  let aIdx = alphaStr.indexOf(needleAlpha);
  while (aIdx !== -1) {
    for (let k = 0; k < needleAlpha.length; k++) {
      set.add(alphaMap[aIdx + k]!);
    }
    aIdx = alphaStr.indexOf(needleAlpha, aIdx + 1);
  }
  return set;
}

export interface SplitFlapDisplayProps {
  text: string;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** Fixed single-row width (pads/truncates to `maxChars`) */
  maxChars?: number;
  /** Multi-row Solari board mode: fixed columns per row with clean word wrap */
  columns?: number;
  /** Maximum rows when `columns` is set (default 5) */
  maxRows?: number;
  /** Highlight matching crib letters directly in amber brass flaps */
  highlightPhrase?: string;
  padChar?: string;
  staggerMs?: number;
  /** Fast no-starvation flip mode for live Bombe candidate sweeps */
  rapid?: boolean;
  /** Play subtle mechanical clack on flip (if global sound toggle is enabled) */
  sound?: boolean;
  /** Base tile tone */
  tone?: "default" | "emerald";
  /** Optional recessed housing label */
  label?: string;
  /** Right-aligned housing metadata */
  meta?: string;
}

export function SplitFlapDisplay({
  text,
  className,
  size = "md",
  maxChars,
  columns,
  maxRows = 5,
  highlightPhrase,
  padChar = " ",
  staggerMs = 22,
  rapid = false,
  sound = false,
  tone = "default",
  label,
  meta,
}: SplitFlapDisplayProps) {
  const isMobile = useSyncExternalStore(subscribeMobile, getIsMobile, () => false);
  const effectiveColumns = columns
    ? isMobile
      ? Math.min(columns, 14)
      : columns
    : undefined;
  const effectiveMaxRows =
    effectiveColumns && columns && effectiveColumns < columns
      ? Math.max(maxRows, Math.ceil((columns * maxRows) / effectiveColumns))
      : maxRows;

  const highlights = useMemo(
    () => computeHighlightIndices(text, highlightPhrase),
    [text, highlightPhrase],
  );

  const rows = useMemo(() => {
    if (effectiveColumns) {
      return layoutBoardRows(text || "", effectiveColumns, effectiveMaxRows);
    }
    const raw = (text || "").toUpperCase();
    if (maxChars) {
      const sliced = raw.slice(0, maxChars).padEnd(maxChars, padChar);
      return [
        sliced.split("").map((char, i) => ({
          char,
          sourceIndex: i < raw.length ? i : -1,
        })),
      ];
    }
    const str = raw.length ? raw : " ";
    return [str.split("").map((char, i) => ({ char, sourceIndex: i }))];
  }, [text, effectiveColumns, effectiveMaxRows, maxChars, padChar]);

  const content = (
    <div className={cn("flex w-full flex-col gap-1.5 sm:gap-2", className)}>
      {rows.map((row, rIdx) => (
        <div
          key={`row-${rIdx}`}
          className="flex w-full min-w-0 flex-nowrap items-stretch gap-[3px] sm:gap-1"
        >
          {row.map((cell, cIdx) => {
            const isHighlighted =
              cell.sourceIndex >= 0 && highlights.has(cell.sourceIndex);
            const cellTone = isHighlighted ? "highlight" : tone;
            const linearIndex = rIdx * (effectiveColumns ?? row.length) + cIdx;
            return (
              <SplitFlapCell
                key={`c-${rIdx}-${cIdx}`}
                value={cell.char}
                delayMs={rapid ? 0 : Math.min(linearIndex * staggerMs, 420)}
                size={size}
                tone={cellTone}
                rapid={rapid}
                sound={sound && cIdx % 2 === 0}
              />
            );
          })}
        </div>
      ))}
    </div>
  );

  if (!label && !meta) return content;

  return (
    <div className="instrument-bay rounded-xl p-3 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-500">
          {label}
        </span>
        {meta && (
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            {meta}
          </span>
        )}
      </div>
      {content}
    </div>
  );
}
