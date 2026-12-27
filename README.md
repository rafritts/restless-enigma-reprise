# Restless Enigma V3

The third generation of [Restless Enigma](https://github.com/rafritts/restless-enigma) — originally shipped in Dec 2023 as a Spring Boot + SvelteKit prototype, rebuilt in Aug 2026 as a client-side TypeScript app, and upgraded in V3 to an **authentic Wehrmacht Enigma I simulator + Turing-Welchman diagonal-board Bombe** with a **Hut 8 electromechanical instrument UI** and multi-row **Solari split-flap boards**.

## What's New in V3

- **Authentic Wehrmacht Enigma I (`@restless/enigma`)**
  - Historical Rotors **I–V** (1930–1938), Reflectors **UKW-A / UKW-B / UKW-C**, configurable **Ringstellung** (`A–Z`), authentic entry+exit offset mechanics, pre-encrypt stepping, genuine **middle-rotor double-stepping anomaly** (`ADU → ADV → AEW → BFX`), and up to **10 Steckerbrett plugboard cables**.
  - Verified against canonical vectors (`AAAAA → BDZGO`) and the official **1930 German Enigma Instruction Manual** message verbatim.
  - Live per-keystroke electrical signal trace (`KEY → PLUG → R → M → L → UKW → L⁻¹ → M⁻¹ → R⁻¹ → PLUG → LAMP`).
- **Real Turing-Welchman Bombe (Menu + Diagonal Board)**
  - Interactive **Crib Crash Elimination** (discards self-encrypting alignments).
  - Live SVG **Menu Graph** showing crib-to-ciphertext loops (closures) and the central input register.
  - **Diagonal-board constraint propagation** cracks up to **10 plugboard cables** in ~80–110ms per wheel order — or sweeps all **60 wheel orders of Rotors I–V** in ~4s inside a browser Web Worker — including all 10 cables originally commented out in the 2023 Java codebase.
- **33× Faster 2023 Legacy Compatibility Mode**
  - Preserves all original 2023 Java/V2 test vectors, accelerated ~33× with precomputed `Uint8Array` rotor core permutations and non-clamped `MessageChannel` cooperative yielding.
- **Hut 8 Instrument UI & Mechanical Solari Split-Flap Boards**
  - True two-phase 3D split-flap fold/unfold, multi-row word-wrapped Solari boards with amber crib highlighting directly on the flaps, non-starving rapid Bombe drum flaps, cumulative-angle rotary dials (no `Z→A` backwards spin), aligned 10-cable color-coded SVG plugboard, clickable QWERTZ lampboard, and an opt-in Web Audio mechanical clack synth.

## Stack

| Layer | Choice |
|-------|--------|
| Monorepo | npm workspaces (`packages/enigma`, `apps/web`) |
| Cipher & Bombe engine | `@restless/enigma` (zero-dependency TypeScript) |
| Web | Next.js 16 (App Router) + React 19 + Tailwind CSS v4 |
| Motion | Framer Motion |
| Execution | Browser Web Worker (zero servers) |
| Host | Vercel |

## Develop

```bash
npm install
npm run dev        # Next.js on :3000
npm test           # 18 unit tests (Legacy + Historical Enigma I + Turing Bombe)
npm run lint       # ESLint
npm run build      # TypeScript + production Next.js build
```

## Deploy (Vercel)

Linked to Vercel under **rafritts-projects/restless-enigma-reprise**.

- Production: https://restless-enigma-reprise.vercel.app
- Root Directory: `apps/web`
- Install: `cd ../.. && npm install`
- Build: `cd ../.. && npm run build -w @restless/enigma-web`
