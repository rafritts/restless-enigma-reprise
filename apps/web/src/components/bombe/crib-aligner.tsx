"use client";

import type { CribAlignment } from "@restless/enigma";
import { cn } from "@/lib/utils";

interface CribAlignerProps {
  alignments: CribAlignment[];
  pinnedOffset: number | null;
  onSelectOffset: (offset: number | null) => void;
  disabled?: boolean;
}

/**
 * Interactive Bletchley Park crib-dragging / crash-elimination strip.
 * Shows why Enigma's "no letter maps to itself" flaw eliminates ~60–85% of offsets immediately.
 */
export function CribAligner({
  alignments,
  pinnedOffset,
  onSelectOffset,
  disabled = false,
}: CribAlignerProps) {
  if (alignments.length === 0) return null;

  const validAlignments = alignments.filter((a) => a.valid);
  const crashCount = alignments.length - validAlignments.length;

  return (
    <div className="instrument-bay space-y-2.5 rounded-xl p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
            Crib Crash Elimination
          </span>
          <span className="font-mono text-[10px] text-emerald-400">
            {validAlignments.length} valid
          </span>
          <span className="font-mono text-[10px] text-red-400/80">
            {crashCount} crashed
          </span>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onSelectOffset(null)}
          className={cn(
            "rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider transition cursor-pointer disabled:opacity-40",
            pinnedOffset === null
              ? "border-amber-400/45 bg-amber-400/15 text-amber-200"
              : "border-white/10 bg-[#12151c] text-zinc-400 hover:text-zinc-200",
          )}
        >
          Auto-Align
        </button>
      </div>

      {/* Offset tick strip */}
      <div className="flex flex-wrap gap-1">
        {alignments.slice(0, 48).map((a) => {
          const isPinned = pinnedOffset === a.alphaOffset;
          return (
            <button
              key={a.alphaOffset}
              type="button"
              disabled={!a.valid || disabled}
              onClick={() =>
                onSelectOffset(isPinned ? null : a.alphaOffset)
              }
              title={
                a.valid
                  ? `Offset +${a.alphaOffset}: ${a.cribAlpha} ↔ ${a.cipherAlpha}${a.matchesWordSpacing ? " (word boundary match)" : ""}`
                  : `Offset +${a.alphaOffset}: CRASH (${a.crashIndices.length} self-encrypting letter${a.crashIndices.length === 1 ? "" : "s"})`
              }
              className={cn(
                "flex h-6 min-w-[26px] items-center justify-center rounded border px-1 font-mono text-[10px] transition",
                !a.valid &&
                  "border-red-500/15 bg-red-950/20 text-red-500/45 line-through cursor-not-allowed",
                a.valid &&
                  !isPinned &&
                  a.matchesWordSpacing &&
                  "border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 cursor-pointer",
                a.valid &&
                  !isPinned &&
                  !a.matchesWordSpacing &&
                  "border-white/12 bg-[#12151c] text-zinc-400 hover:border-white/25 hover:text-zinc-100 cursor-pointer",
                isPinned &&
                  "border-amber-300 bg-amber-400/25 text-amber-100 font-bold cursor-pointer",
              )}
            >
              {a.alphaOffset}
            </button>
          );
        })}
        {alignments.length > 48 && (
          <span className="self-center font-mono text-[10px] text-zinc-600">
            +{alignments.length - 48} more
          </span>
        )}
      </div>

      <p className="font-mono text-[10px] text-zinc-500">
        Strikethrough offsets have a letter encrypting to itself (impossible on
        Enigma). Highlighted green offsets also align with ciphertext word spaces.
      </p>
    </div>
  );
}
