"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  isSoundEnabled,
  setSoundEnabled,
  subscribeSound,
} from "@/lib/sound";

const NAV = [
  { href: "/", label: "Briefing", code: "00" },
  { href: "/enigma", label: "Enigma I", code: "01" },
  { href: "/bombe", label: "Bombe", code: "02" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const soundOn = useSyncExternalStore(
    subscribeSound,
    isSoundEnabled,
    () => false,
  );

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#08090b]/88 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-md border border-amber-400/35 bg-[#12100b] shadow-[inset_0_1px_0_rgba(251,191,36,0.2)] sm:h-9 sm:w-9">
            <span className="font-mono text-xs font-bold tracking-wider text-amber-300">
              H8
            </span>
          </div>
          <div className="hidden leading-tight sm:block">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-[#ece8df]">
                Restless Enigma
              </span>
              <span className="rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-amber-300">
                V3
              </span>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
              Enigma I · Turing-Welchman Bombe
            </div>
          </div>
        </Link>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <nav
            aria-label="Primary"
            className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#0e1015] p-1"
          >
            {NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors sm:px-3 sm:text-xs sm:tracking-[0.1em]",
                    active
                      ? "bg-amber-400/15 text-amber-200 ring-1 ring-inset ring-amber-400/30"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200",
                  )}
                >
                  <span className="hidden text-[10px] text-zinc-600 md:inline">
                    {item.code}
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundOn)}
            aria-pressed={soundOn}
            title={soundOn ? "Mute mechanical audio" : "Enable mechanical clack audio"}
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer sm:h-9 sm:px-2.5",
              soundOn
                ? "border-amber-400/35 bg-amber-400/12 text-amber-200"
                : "border-white/[0.08] bg-[#0e1015] text-zinc-500 hover:border-white/15 hover:text-zinc-300",
            )}
          >
            {soundOn ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden md:inline">{soundOn ? "Click On" : "Muted"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
