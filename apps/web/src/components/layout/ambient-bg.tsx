"use client";

/**
 * Precision drafting / Hut 8 dark workbench backdrop.
 * Clean machined surface with subtle coordinate grid and warm overhead brass lamp falloff.
 */
export function AmbientBg() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#08090b]"
    >
      {/* Subtle warm tungsten desk overhead glow */}
      <div className="absolute -top-48 left-1/2 h-[480px] w-[960px] -translate-x-1/2 rounded-full bg-amber-500/[0.055] blur-[130px]" />

      {/* Precision drafting grid */}
      <div
        className="absolute inset-0 opacity-[0.42]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage:
            "radial-gradient(ellipse 80% 65% at 50% 0%, black 15%, transparent 80%)",
        }}
      />

      {/* Vignette */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#050608]" />
    </div>
  );
}
