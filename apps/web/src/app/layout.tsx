import type { Metadata } from "next";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import { SiteHeader } from "@/components/layout/site-header";
import { AmbientBg } from "@/components/layout/ambient-bg";
import { BUILD_INFO } from "@/lib/build-info";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Restless Enigma V3 · Enigma I & Turing-Welchman Bombe",
    template: "%s · Restless Enigma V3",
  },
  description:
    "Authentic Wehrmacht Enigma I simulator and Turing-Welchman diagonal-board Bombe — cracking up to 10 plugboard cables in the browser with mechanical Solari split-flap telemetry.",
  openGraph: {
    title: "Restless Enigma V3",
    description:
      "Authentic Wehrmacht Enigma I + Turing-Welchman Bombe in pure TypeScript with Solari split-flap displays.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${spaceGrotesk.variable} ${ibmPlexMono.variable} antialiased`}
      >
        <AmbientBg />
        <SiteHeader />
        <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          {children}
        </main>
        <footer className="border-t border-white/[0.06] py-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-600 sm:px-6">
            <span>Restless Enigma V3 · Hut 8 Instrument</span>
            <div className="flex flex-wrap items-center gap-3">
              <span>Client-side Web Worker · Zero Servers · Rotors I–V</span>
              <span
                title={`Built ${BUILD_INFO.builtAt}`}
                className="rounded border border-white/[0.08] bg-[#0e1015] px-1.5 py-0.5 text-[10px] tracking-normal text-zinc-400 normal-case"
              >
                build {BUILD_INFO.id}
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
