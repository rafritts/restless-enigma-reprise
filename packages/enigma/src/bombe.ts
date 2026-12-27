import { DEFAULT_CRIB } from "./defaults";
import { encodeMessage } from "./machine";
import {
  generatePlugboardSettings,
  generatePlugboardTables,
  totalBombeSettings,
} from "./plugboard";
import { REFLECTOR_TABLE, ROTOR_1, ROTOR_2, ROTOR_3 } from "./rotors";
import type {
  BombeProgressCallback,
  BombeResult,
  BombeSearchCursor,
  EnigmaSettings,
} from "./types";

export interface BombeOptions {
  message: string;
  crib?: string;
  /** Resume scanning from this cursor (after a previous hit or interrupt) */
  resumeFrom?: BombeSearchCursor | null;
  onProgress?: BombeProgressCallback;
  progressEvery?: number;
  shouldCancel?: () => boolean;
  /** Minimum ms between cooperative event-loop yields (default 16ms) */
  yieldIntervalMs?: number;
  /** Legacy compatibility option (ignored when yieldIntervalMs is used unless very small) */
  yieldEvery?: number;
}

function posChar(n: number): string {
  return String.fromCharCode(65 + n);
}

function emptyCursor(): BombeSearchCursor {
  return {
    r1: 0,
    r2: 0,
    r3: 0,
    plugIndex: 0,
    attemptsSoFar: 0,
    matchesFound: 0,
    elapsedMsSoFar: 0,
  };
}

/** Advance past the current (r1,r2,r3,plugIndex) slot. Null if search space is done. */
export function advanceCursor(
  cursor: BombeSearchCursor,
  plugCount: number,
): BombeSearchCursor | null {
  let { r1, r2, r3, plugIndex } = cursor;
  plugIndex += 1;
  if (plugIndex >= plugCount) {
    plugIndex = 0;
    r3 += 1;
    if (r3 >= 26) {
      r3 = 0;
      r2 += 1;
      if (r2 >= 26) {
        r2 = 0;
        r1 += 1;
        if (r1 >= 26) return null;
      }
    }
  }
  return { ...cursor, r1, r2, r3, plugIndex };
}

function createCooperativeYield(): { yieldNow: () => Promise<void>; close: () => void } {
  if (typeof MessageChannel !== "undefined") {
    const channel = new MessageChannel();
    return {
      yieldNow: () =>
        new Promise<void>((resolve) => {
          channel.port1.onmessage = () => resolve();
          channel.port2.postMessage(null);
        }),
      close: () => {
        channel.port1.close();
        channel.port2.close();
      },
    };
  }
  return {
    yieldNow: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
    close: () => {},
  };
}

/** Check if needle occurs inside haystack (byte arrays). */
function containsSubarray(
  haystack: Uint8Array,
  haystackLen: number,
  needle: Uint8Array,
  needleLen: number,
): boolean {
  if (needleLen === 0) return true;
  if (needleLen > haystackLen) return false;
  const first = needle[0]!;
  const maxStart = haystackLen - needleLen;
  outer: for (let i = 0; i <= maxStart; i++) {
    if (haystack[i] !== first) continue;
    for (let j = 1; j < needleLen; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

/**
 * High-speed brute-force legacy Bombe (Uint8Array tables, zero inner-loop allocations,
 * non-clamped cooperative yielding).
 * Stops at the first crib hit; call again with `resumeFrom` to find the next.
 */
export async function breakEnigma(options: BombeOptions): Promise<BombeResult> {
  const crib = (options.crib?.trim() ? options.crib : DEFAULT_CRIB).toUpperCase();
  const message = options.message.toUpperCase();
  const progressEvery = options.progressEvery ?? 40_000;
  const yieldIntervalMs = options.yieldIntervalMs ?? 16;

  const plugboards = generatePlugboardSettings();
  const plugTables = generatePlugboardTables();
  const plugCount = plugboards.length;
  const total = totalBombeSettings();

  const startCursor = options.resumeFrom ?? emptyCursor();
  const started = performance.now();
  let lastYield = started;
  let attempts = startCursor.attemptsSoFar;
  let matchesFound = startCursor.matchesFound;

  // Pre-encode message and crib to raw byte codes (A-Z -> 65..90, others unchanged)
  const msgLen = message.length;
  const msgCodes = new Uint8Array(msgLen);
  const msgIsAlpha = new Uint8Array(msgLen);
  for (let i = 0; i < msgLen; i++) {
    const c = message.charCodeAt(i);
    if (c >= 65 && c <= 90) {
      msgCodes[i] = c - 65;
      msgIsAlpha[i] = 1;
    } else {
      msgCodes[i] = c & 0xff;
      msgIsAlpha[i] = 0;
    }
  }

  const cribLen = crib.length;
  const cribBytes = new Uint8Array(cribLen);
  for (let i = 0; i < cribLen; i++) {
    cribBytes[i] = crib.charCodeAt(i) & 0xff;
  }

  const decodedBuf = new Uint8Array(msgLen);

  // Local references for V8 JIT friendliness
  const r1Fwd = ROTOR_1.fwd;
  const r2Fwd = ROTOR_2.fwd;
  const r3Fwd = ROTOR_3.fwd;
  const r1Inv = ROTOR_1.inv;
  const r2Inv = ROTOR_2.inv;
  const r3Inv = ROTOR_3.inv;
  const r2Notch = ROTOR_2.notchIndex;
  const r3Notch = ROTOR_3.notchIndex;
  const ref = REFLECTOR_TABLE;

  let curR1 = startCursor.r1;
  let curR2 = startCursor.r2;
  let curR3 = startCursor.r3;
  let curPlugIdx = Math.min(startCursor.plugIndex, plugCount - 1);

  const buildSettings = (r1: number, r2: number, r3: number, pIdx: number): EnigmaSettings => ({
    rotor1Position: posChar(r1),
    rotor2Position: posChar(r2),
    rotor3Position: posChar(r3),
    plugboardSwaps: { ...(plugboards[pIdx] ?? {}) },
  });

  const elapsed = () =>
    startCursor.elapsedMsSoFar + (performance.now() - started);

  const emit = (
    status: BombeResult["bombeResultStatus"] | "STARTED" | "IN_PROGRESS",
  ) => {
    options.onProgress?.({
      numberOfAttempts: attempts,
      totalSettings: total,
      elapsedMs: elapsed(),
      currentSetting: buildSettings(curR1, curR2, curR3, curPlugIdx),
      matchesFound,
      status:
        status === "SUCCESS" || status === "FAILURE"
          ? "COMPLETE"
          : status === "INTERRUPTED"
            ? "USER_INTERRUPTED"
            : status,
    });
  };

  const { yieldNow, close } = createCooperativeYield();

  try {
    emit("STARTED");

    // Precompute unsteckered rotor permutations per (r1, r2, r3) across msgLen!
    // Wait: for a fixed (r1, r2, r3), the rotor core permutation at character index i
    // is IDENTICAL across all 326 plugboards! We can precompute core[i] once per rotor state
    // (only for the 26 possible input codes? Actually even simpler: precomputing the
    // rotor offsets per alpha character saves rotor stepping 326x!).
    const alphaCount = msgIsAlpha.reduce((acc, v) => acc + v, 0);
    const stepO1 = new Uint8Array(alphaCount);
    const stepO2 = new Uint8Array(alphaCount);
    const stepO3 = new Uint8Array(alphaCount);
    // And even better: precompute the 26-entry core permutation for each alpha position
    // once per (r1, r2, r3) -> 326 plugboard tests become JUST 3 table lookups per char!!
    const corePerm = new Uint8Array(alphaCount * 26);

    for (let r1 = startCursor.r1; r1 < 26; r1++) {
      const r2Start = r1 === startCursor.r1 ? startCursor.r2 : 0;
      for (let r2 = r2Start; r2 < 26; r2++) {
        const r3Start =
          r1 === startCursor.r1 && r2 === startCursor.r2 ? startCursor.r3 : 0;
        for (let r3 = r3Start; r3 < 26; r3++) {
          // Precompute rotor offsets & full 26-letter core permutation for every alpha char ONCE
          let o1 = r1;
          let o2 = r2;
          let o3 = r3;
          for (let a = 0; a < alphaCount; a++) {
            stepO1[a] = o1;
            stepO2[a] = o2;
            stepO3[a] = o3;
            const base = a * 26;
            for (let ch = 0; ch < 26; ch++) {
              let t = ch + o1;
              if (t >= 26) t -= 26;
              const f1 = r1Fwd[t]!;

              t = f1 + o2;
              if (t >= 26) t -= 26;
              const f2 = r2Fwd[t]!;

              t = f2 + o3;
              if (t >= 26) t -= 26;
              const f3 = r3Fwd[t]!;

              const rf = ref[f3]!;

              t = r3Inv[rf]! - o3;
              if (t < 0) t += 26;
              const b3 = t;

              t = r2Inv[b3]! - o2;
              if (t < 0) t += 26;
              const b2 = t;

              t = r1Inv[b2]! - o1;
              if (t < 0) t += 26;
              corePerm[base + ch] = t;
            }
            // Advance rotors (legacy post-encrypt stepping)
            o3 = o3 === 25 ? 0 : o3 + 1;
            if (o3 === r3Notch) {
              o2 = o2 === 25 ? 0 : o2 + 1;
              if (o2 === r2Notch) {
                o1 = o1 === 25 ? 0 : o1 + 1;
              }
            }
          }

          const plugStart =
            r1 === startCursor.r1 &&
            r2 === startCursor.r2 &&
            r3 === startCursor.r3
              ? startCursor.plugIndex
              : 0;

          for (let plugIndex = plugStart; plugIndex < plugCount; plugIndex++) {
            if (options.shouldCancel?.()) {
              curR1 = r1;
              curR2 = r2;
              curR3 = r3;
              curPlugIdx = plugIndex;
              const settings = buildSettings(r1, r2, r3, plugIndex);
              const cur: BombeSearchCursor = {
                r1,
                r2,
                r3,
                plugIndex,
                attemptsSoFar: attempts,
                matchesFound,
                elapsedMsSoFar: elapsed(),
              };
              emit("INTERRUPTED");
              return {
                decodedMessage: encodeMessage(message, settings),
                settings,
                numberOfAttempts: attempts,
                elapsedMs: elapsed(),
                bombeResultStatus: "INTERRUPTED",
                matchIndex: matchesFound,
                resumeCursor: cur,
              };
            }

            const plug = plugTables[plugIndex]!;
            let aIdx = 0;
            for (let i = 0; i < msgLen; i++) {
              if (msgIsAlpha[i] === 1) {
                const pIn = plug[msgCodes[i]!]!;
                const mid = corePerm[aIdx * 26 + pIn]!;
                decodedBuf[i] = 65 + plug[mid]!;
                aIdx++;
              } else {
                decodedBuf[i] = msgCodes[i]!;
              }
            }

            attempts++;

            if (containsSubarray(decodedBuf, msgLen, cribBytes, cribLen)) {
              curR1 = r1;
              curR2 = r2;
              curR3 = r3;
              curPlugIdx = plugIndex;
              matchesFound += 1;
              const settings = buildSettings(r1, r2, r3, plugIndex);
              const decoded = encodeMessage(message, settings);
              const next = advanceCursor(
                {
                  r1,
                  r2,
                  r3,
                  plugIndex,
                  attemptsSoFar: attempts,
                  matchesFound,
                  elapsedMsSoFar: elapsed(),
                },
                plugCount,
              );
              emit("SUCCESS");
              return {
                decodedMessage: decoded,
                settings,
                numberOfAttempts: attempts,
                elapsedMs: elapsed(),
                bombeResultStatus: "SUCCESS",
                matchIndex: matchesFound,
                resumeCursor: next,
              };
            }

            if (attempts % progressEvery === 0) {
              curR1 = r1;
              curR2 = r2;
              curR3 = r3;
              curPlugIdx = plugIndex;
              emit("IN_PROGRESS");
            }
          }

          // Time-sliced cooperative yield once per rotor triple (every ~16ms)
          const now = performance.now();
          if (now - lastYield >= yieldIntervalMs) {
            lastYield = now;
            await yieldNow();
          }
        }
      }
    }

    curR1 = 25;
    curR2 = 25;
    curR3 = 25;
    curPlugIdx = plugCount - 1;
    emit("FAILURE");
    return {
      decodedMessage: message,
      settings: buildSettings(curR1, curR2, curR3, curPlugIdx),
      numberOfAttempts: attempts,
      elapsedMs: elapsed(),
      bombeResultStatus: "FAILURE",
      matchIndex: matchesFound,
      resumeCursor: null,
    };
  } finally {
    close();
  }
}

export { totalBombeSettings };
