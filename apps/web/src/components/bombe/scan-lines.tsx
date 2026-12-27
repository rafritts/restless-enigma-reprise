"use client";

import { motion } from "framer-motion";

/** Subtle phosphor/brass oscilloscope scan sweep while Bombe relays are running */
export function ScanLines({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
    >
      <motion.div
        className="absolute inset-x-0 h-20 bg-gradient-to-b from-transparent via-amber-400/[0.08] to-transparent"
        initial={{ top: "-25%" }}
        animate={{ top: ["-25%", "115%"] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
      />
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.08) 3px)",
        }}
      />
    </div>
  );
}
