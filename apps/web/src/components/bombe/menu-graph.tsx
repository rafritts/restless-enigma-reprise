"use client";

import { useMemo } from "react";
import type { BombeMenu } from "@restless/enigma";
import { cn } from "@/lib/utils";

interface MenuGraphProps {
  menu: BombeMenu | null;
  className?: string;
}

/**
 * Interactive SVG visualization of a Turing-Welchman Bombe Menu Graph.
 * Shows crib-to-ciphertext letter loops (closures) and highlights the central input register.
 */
export function MenuGraph({ menu, className }: MenuGraphProps) {
  const layout = useMemo(() => {
    if (!menu || menu.nodes.length === 0) return null;

    const width = 440;
    const height = 240;
    const cx = width / 2;
    const cy = height / 2;
    const rx = 168;
    const ry = 88;

    // Place central letter near top-center, remaining nodes evenly around ellipse
    const others = menu.nodes.filter((n) => n !== menu.centralLetter);
    const ordered = [menu.centralLetter, ...others];

    const coords = new Map<string, { x: number; y: number }>();
    ordered.forEach((node, i) => {
      const angle = (i / ordered.length) * Math.PI * 2 - Math.PI / 2;
      coords.set(node, {
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      });
    });

    // Track parallel edges between the same unordered pair so curves fan apart
    const pairCounts = new Map<string, number>();
    const pairSeen = new Map<string, number>();
    for (const e of menu.edges) {
      const key = [e.from, e.to].sort().join("");
      pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
    }

    const renderedEdges = menu.edges.map((e, idx) => {
      const p1 = coords.get(e.from)!;
      const p2 = coords.get(e.to)!;
      const key = [e.from, e.to].sort().join("");
      const total = pairCounts.get(key) ?? 1;
      const k = pairSeen.get(key) ?? 0;
      pairSeen.set(key, k + 1);

      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      // Slight curvature for parallel edges or to pull lines slightly away from center clutter
      const spread = total > 1 ? (k - (total - 1) / 2) * 26 : 8;
      const qx = mx + nx * spread;
      const qy = my + ny * spread;

      // Label position along quadratic curve at t=0.5
      const lx = 0.25 * p1.x + 0.5 * qx + 0.25 * p2.x;
      const ly = 0.25 * p1.y + 0.5 * qy + 0.25 * p2.y;

      return {
        id: `${e.from}-${e.to}-${e.stepOffset}-${idx}`,
        d: `M ${p1.x} ${p1.y} Q ${qx} ${qy} ${p2.x} ${p2.y}`,
        lx,
        ly,
        step: e.alphaPosition,
        touchesCentral:
          e.from === menu.centralLetter || e.to === menu.centralLetter,
      };
    });

    return { width, height, ordered, coords, renderedEdges };
  }, [menu]);

  if (!menu || !layout) {
    return (
      <div
        className={cn(
          "instrument-bay flex h-44 items-center justify-center rounded-xl p-4 text-center font-mono text-xs text-zinc-500",
          className,
        )}
      >
        Enter ciphertext + a crash-free crib to construct the Turing-Welchman menu graph.
      </div>
    );
  }

  const strengthColor =
    menu.strength === "strong"
      ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-300"
      : menu.strength === "moderate"
        ? "border-amber-400/35 bg-amber-400/10 text-amber-300"
        : "border-red-400/35 bg-red-500/10 text-red-300";

  return (
    <div className={cn("instrument-bay rounded-xl p-3.5", className)}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
            Turing-Welchman Menu
          </span>
          <span
            className={cn(
              "rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider",
              strengthColor,
            )}
          >
            {menu.strength} · {menu.closureCount}{" "}
            {menu.closureCount === 1 ? "loop" : "loops"}
          </span>
        </div>
        <span className="font-mono text-[10px] text-zinc-500">
          REG <strong className="text-amber-300">{menu.centralLetter}</strong> ·{" "}
          {menu.nodes.length} nodes · {menu.edges.length} links
        </span>
      </div>

      <svg
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className="h-48 w-full select-none"
      >
        {/* Edges */}
        {layout.renderedEdges.map((edge) => (
          <g key={edge.id}>
            <path
              d={edge.d}
              fill="none"
              stroke={
                edge.touchesCentral
                  ? "rgba(245, 166, 35, 0.55)"
                  : "rgba(148, 163, 184, 0.28)"
              }
              strokeWidth={edge.touchesCentral ? 1.6 : 1.2}
            />
            <rect
              x={edge.lx - 9}
              y={edge.ly - 6}
              width={18}
              height={12}
              rx={3}
              fill="#07080b"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="0.7"
            />
            <text
              x={edge.lx}
              y={edge.ly + 3}
              textAnchor="middle"
              className="fill-zinc-400 font-mono text-[8px]"
            >
              {edge.step}
            </text>
          </g>
        ))}

        {/* Nodes */}
        {layout.ordered.map((node) => {
          const p = layout.coords.get(node)!;
          const isCentral = node === menu.centralLetter;
          return (
            <g key={node}>
              {isCentral && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={17}
                  fill="none"
                  stroke="rgba(245,166,35,0.35)"
                  strokeWidth="1.2"
                  strokeDasharray="3 2"
                />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={12.5}
                fill={isCentral ? "#271b08" : "#11141c"}
                stroke={isCentral ? "#f5a623" : "rgba(255,255,255,0.22)"}
                strokeWidth={isCentral ? 1.8 : 1.1}
              />
              <text
                x={p.x}
                y={p.y + 4}
                textAnchor="middle"
                className={cn(
                  "font-mono text-[11px] font-bold",
                  isCentral ? "fill-amber-200" : "fill-[#ece8df]",
                )}
              >
                {node}
              </text>
            </g>
          );
        })}
      </svg>

      <p className="mt-1 font-mono text-[10px] leading-relaxed text-zinc-500">
        Each edge connects a crib letter to its ciphertext letter at step N. Closed
        loops let the diagonal board discard contradictory rotor keys without
        brute-forcing plugboard cables.
      </p>
    </div>
  );
}
