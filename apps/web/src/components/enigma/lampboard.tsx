"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** Historical German Enigma QWERTZ lamp/key layout */
const ROWS = ["QWERTZUIO", "ASDFGHJK", "PYXCVBNML"];

interface LampboardProps {
  /** Most recently encrypted output letter */
  activeLetter?: string | null;
  /** Monotonic counter so identical consecutive output letters re-flash */
  flashKey?: number;
  /** Optional click handler to type directly on the lampboard/keyboard */
  onKeyPress?: (letter: string) => void;
  className?: string;
}

export function Lampboard({
  activeLetter,
  flashKey = 0,
  onKeyPress,
  className,
}: LampboardProps) {
  const [dismissedKey, setDismissedKey] = useState(0);

  useEffect(() => {
    if (!activeLetter || flashKey === 0) return;
    const id = window.setTimeout(() => setDismissedKey(flashKey), 320);
    return () => window.clearTimeout(id);
  }, [activeLetter, flashKey]);

  const upper = activeLetter?.toUpperCase() ?? null;
  const lit =
    upper && /[A-Z]/.test(upper) && flashKey > 0 && dismissedKey !== flashKey
      ? upper
      : null;

  return (
    <div className={cn("space-y-2.5", className)}>
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
          Glühlampenfeld · QWERTZ Lampboard
        </span>
        {onKeyPress && (
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-600">
            Click keys to type
          </span>
        )}
      </div>

      <div className="instrument-bay space-y-2 rounded-xl p-3.5 sm:p-4">
        {ROWS.map((row, ri) => (
          <div
            key={row}
            className="flex justify-center gap-1.5 sm:gap-2"
            style={{ paddingLeft: ri === 1 ? 10 : ri === 2 ? 4 : 0 }}
          >
            {row.split("").map((letter) => {
              const on = lit === letter;
              return (
                <motion.button
                  key={letter}
                  type="button"
                  onClick={() => onKeyPress?.(letter)}
                  animate={{
                    scale: on ? 1.09 : 1,
                    boxShadow: on
                      ? "0 0 26px rgba(245,166,35,0.72), inset 0 0 12px rgba(254,240,138,0.55)"
                      : "inset 0 2px 4px rgba(0,0,0,0.8)",
                  }}
                  transition={{ type: "spring", stiffness: 460, damping: 26 }}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-colors sm:h-9 sm:w-9 sm:text-sm",
                    onKeyPress ? "cursor-pointer" : "cursor-default",
                    on
                      ? "border-amber-200 bg-amber-300/35 text-amber-50"
                      : "border-white/10 bg-[#10131a] text-zinc-500 hover:border-white/25 hover:text-zinc-200",
                  )}
                >
                  {letter}
                </motion.button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
