import { MAX_HISTORICAL_PLUGBOARD_CABLES } from "./defaults";
import { encodeHistoricalMessage } from "./historical-machine";
import {
  ALL_HISTORICAL_ROTOR_ORDERS,
  HISTORICAL_REFLECTORS,
  HISTORICAL_ROTORS,
} from "./rotors";
import type {
  BombeMenu,
  CribAlignment,
  HistoricalEnigmaSettings,
  HistoricalRotorId,
  MenuEdge,
  PlugboardMap,
  ReflectorId,
  TuringBombeProgressCallback,
  TuringBombeResult,
  TuringBombeStop,
} from "./types";

function extractAlphaWithMap(text: string): { alpha: string; charMap: number[] } {
  const upper = text.toUpperCase();
  let alpha = "";
  const charMap: number[] = [];
  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      alpha += upper[i]!;
      charMap.push(i);
    }
  }
  return { alpha, charMap };
}

/**
 * Slide `crib` across `ciphertext` and identify every crash-free alignment.
 * Enigma can NEVER encrypt a letter to itself, so any alignment where
 * crib[i] === ciphertext[offset + i] is mathematically impossible.
 */
export function findCribAlignments(
  ciphertext: string,
  crib: string,
): CribAlignment[] {
  const { alpha: cipherAlpha, charMap } = extractAlphaWithMap(ciphertext);
  const { alpha: cribAlpha } = extractAlphaWithMap(crib);

  if (cribAlpha.length === 0 || cribAlpha.length > cipherAlpha.length) {
    return [];
  }

  const trimmedCrib = crib.trim().toUpperCase();
  const cribHasSpaces = /\s/.test(trimmedCrib);
  const cipherHasSpaces = /\s/.test(ciphertext);
  const upperCipher = ciphertext.toUpperCase();

  // Compute expected relative space positions inside trimmedCrib
  const cribWordLengths: number[] = trimmedCrib
    .split(/[^A-Z]+/)
    .filter(Boolean)
    .map((w) => w.length);

  const alignments: CribAlignment[] = [];
  const maxOffset = cipherAlpha.length - cribAlpha.length;

  for (let alphaOffset = 0; alphaOffset <= maxOffset; alphaOffset++) {
    const slice = cipherAlpha.slice(alphaOffset, alphaOffset + cribAlpha.length);
    const crashIndices: number[] = [];
    for (let k = 0; k < cribAlpha.length; k++) {
      if (slice[k] === cribAlpha[k]) {
        crashIndices.push(k);
      }
    }

    const charOffset = charMap[alphaOffset]!;
    let matchesWordSpacing = false;

    if (cipherHasSpaces) {
      // Check if word boundaries align naturally with ciphertext spacing
      const beforeChar = charOffset > 0 ? upperCipher[charOffset - 1]! : " ";
      const startsAtBoundary = beforeChar < "A" || beforeChar > "Z";
      if (startsAtBoundary && cribWordLengths.length > 0) {
        if (!cribHasSpaces) {
          // Single-word crib: check that it stays contiguous and ends at a boundary or mid-word
          const endCharIdx = charMap[alphaOffset + cribAlpha.length - 1]!;
          const contiguous = endCharIdx - charOffset === cribAlpha.length - 1;
          const afterChar =
            endCharIdx + 1 < upperCipher.length ? upperCipher[endCharIdx + 1]! : " ";
          const endsAtBoundary = afterChar < "A" || afterChar > "Z";
          matchesWordSpacing = contiguous && endsAtBoundary;
        } else {
          // Multi-word crib: check every word boundary matches non-alpha separators
          let ok = true;
          let pos = alphaOffset;
          for (let w = 0; w < cribWordLengths.length; w++) {
            const wLen = cribWordLengths[w]!;
            const startC = charMap[pos]!;
            const endC = charMap[pos + wLen - 1]!;
            if (endC - startC !== wLen - 1) {
              ok = false;
              break;
            }
            if (w + 1 < cribWordLengths.length) {
              const nextStartC = charMap[pos + wLen]!;
              if (nextStartC === endC + 1) {
                ok = false;
                break;
              }
            }
            pos += wLen;
          }
          matchesWordSpacing = ok;
        }
      }
    }

    alignments.push({
      alphaOffset,
      charOffset,
      cipherAlpha: slice,
      cribAlpha,
      valid: crashIndices.length === 0,
      crashIndices,
      matchesWordSpacing,
    });
  }

  return alignments;
}

/**
 * Construct the Turing-Welchman menu graph for a specific crib alignment.
 * Computes connected components, independent loop (closure) count, and optimal central register.
 */
export function buildBombeMenu(
  ciphertext: string,
  crib: string,
  alphaOffset: number,
): BombeMenu | null {
  const { alpha: cipherAlpha, charMap } = extractAlphaWithMap(ciphertext);
  const { alpha: cribAlpha } = extractAlphaWithMap(crib);

  if (
    cribAlpha.length === 0 ||
    alphaOffset < 0 ||
    alphaOffset + cribAlpha.length > cipherAlpha.length
  ) {
    return null;
  }

  const cipherSeg = cipherAlpha.slice(alphaOffset, alphaOffset + cribAlpha.length);
  const edges: MenuEdge[] = [];
  const adj = new Map<string, string[]>();

  for (let i = 0; i < cribAlpha.length; i++) {
    const u = cribAlpha[i]!;
    const v = cipherSeg[i]!;
    if (u === v) return null; // self-encryption crash
    edges.push({
      from: u,
      to: v,
      stepOffset: i,
      alphaPosition: alphaOffset + i + 1,
    });
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.has(v)) adj.set(v, []);
    adj.get(u)!.push(v);
    adj.get(v)!.push(u);
  }

  const nodes = Array.from(adj.keys()).sort();

  // Count connected components and component sizes
  const visited = new Set<string>();
  const nodeCompSize = new Map<string, number>();
  const nodeCompEdges = new Map<string, number>();
  let componentCount = 0;

  for (const n of nodes) {
    if (visited.has(n)) continue;
    componentCount++;
    const stack = [n];
    const compNodes: string[] = [];
    visited.add(n);
    while (stack.length > 0) {
      const cur = stack.pop()!;
      compNodes.push(cur);
      for (const nxt of adj.get(cur) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          stack.push(nxt);
        }
      }
    }
    let degreeSum = 0;
    for (const cn of compNodes) degreeSum += adj.get(cn)!.length;
    const compEdgeCount = degreeSum / 2;
    for (const cn of compNodes) {
      nodeCompSize.set(cn, compNodes.length);
      nodeCompEdges.set(cn, compEdgeCount);
    }
  }

  // Cyclomatic number = E - V + C (number of independent closures / loops)
  const closureCount = Math.max(0, edges.length - nodes.length + componentCount);

  // Pick central register: prefer node in component with most closures, then highest degree
  let centralLetter = nodes[0] ?? "A";
  let bestRank = -1;
  for (const n of nodes) {
    const compClosures = (nodeCompEdges.get(n) ?? 0) - (nodeCompSize.get(n) ?? 1) + 1;
    const deg = adj.get(n)!.length;
    const rank = compClosures * 1000 + (nodeCompSize.get(n) ?? 0) * 20 + deg;
    if (rank > bestRank) {
      bestRank = rank;
      centralLetter = n;
    }
  }

  const strength: BombeMenu["strength"] =
    closureCount >= 2 || (closureCount >= 1 && edges.length >= 10)
      ? "strong"
      : closureCount >= 1 || edges.length >= 8
        ? "moderate"
        : "weak";

  return {
    cribAlpha,
    cipherAlpha: cipherSeg,
    alphaOffset,
    charOffset: charMap[alphaOffset] ?? 0,
    nodes,
    edges,
    centralLetter,
    componentCount,
    closureCount,
    strength,
  };
}

// Common English/German-friendly letter frequency log weights + top bigrams for stop ranking
const LETTER_FREQ = [
  8.2, 1.5, 2.8, 4.3, 12.7, 2.2, 2.0, 6.1, 7.0, 0.15, 0.77, 4.0, 2.4,
  6.7, 7.5, 1.9, 0.1, 6.0, 6.3, 9.1, 2.8, 1.0, 2.4, 0.15, 2.0, 0.07,
];

const COMMON_BIGRAMS = new Set([
  "TH", "HE", "IN", "ER", "AN", "RE", "ON", "AT", "EN", "ND",
  "TI", "ES", "OR", "TE", "OF", "ED", "IS", "IT", "AL", "AR",
  "ST", "TO", "NT", "NG", "SE", "HA", "AS", "OU", "IO", "LE",
  "VE", "CO", "ME", "DE", "HI", "RI", "RO", "IC", "NE", "EA",
  "RA", "CE", "CH", "EI", "GE", "IE", "UN", "BE", "TE", "WE",
]);

/** Score decoded plaintext cleanliness (higher = more natural language). */
export function scorePlaintext(text: string): number {
  const counts = new Int32Array(26);
  let n = 0;
  let freqSum = 0;
  let bigramHits = 0;
  let prev = -1;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i) - 65;
    if (code >= 0 && code < 26) {
      counts[code] = counts[code]! + 1;
      n++;
      freqSum += LETTER_FREQ[code]!;
      if (prev !== -1) {
        const bg = String.fromCharCode(65 + prev, 65 + code);
        if (COMMON_BIGRAMS.has(bg)) bigramHits++;
      }
      prev = code;
    } else {
      prev = -1;
    }
  }

  if (n === 0) return 0;

  // Index of Coincidence (~0.066 for English/German vs ~0.0385 for random)
  let icNum = 0;
  for (let i = 0; i < 26; i++) {
    const c = counts[i]!;
    icNum += c * (c - 1);
  }
  const ic = n > 1 ? icNum / (n * (n - 1)) : 0;

  const avgFreq = freqSum / n;
  const bigramRate = n > 1 ? bigramHits / (n - 1) : 0;
  return avgFreq * 10 + ic * 800 + bigramRate * 120;
}

export interface TuringBombeOptions {
  ciphertext: string;
  crib: string;
  /** Rotor orders to search. Defaults to all 60 orders of I–V. */
  rotorOrders?: readonly [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId][];
  /** Reflector (default "B") */
  reflector?: ReflectorId;
  /** Ring settings [L, M, R] (default ["A","A","A"]) */
  rings?: [string, string, string];
  /** Pin a specific crib alphabetic offset, or omit to test all valid alignments */
  pinnedAlphaOffset?: number | null;
  /** Maximum plugboard cables allowed (default 10) */
  maxCables?: number;
  /** Maximum stops to keep (default 25) */
  maxStops?: number;
  onProgress?: TuringBombeProgressCallback;
  shouldCancel?: () => boolean;
  yieldIntervalMs?: number;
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

function ringToIndex(ch: string | undefined): number {
  if (!ch) return 0;
  const c = ch.toUpperCase().charCodeAt(0) - 65;
  return c >= 0 && c < 26 ? c : 0;
}

/**
 * Authentic Turing-Welchman Bombe with Diagonal Board constraint propagation.
 *
 * Instead of brute-forcing plugboard cables (which fails past 1 cable),
 * the Bombe sweeps only the 17,576 rotor positions per wheel order and
 * uses the crib-to-ciphertext menu + diagonal board involution rule
 * (S(a)=b <=> S(b)=a) to eliminate contradictions and deduce up to 10 cables directly.
 */
export async function runTuringBombe(
  options: TuringBombeOptions,
): Promise<TuringBombeResult> {
  const started = performance.now();
  let lastYield = started;
  const yieldIntervalMs = options.yieldIntervalMs ?? 16;
  const reflectorId: ReflectorId = options.reflector ?? "B";
  const reflectorSpec = HISTORICAL_REFLECTORS[reflectorId];
  const refTable = reflectorSpec.table;
  const rings: [string, string, string] = options.rings ?? ["A", "A", "A"];
  const ringL = ringToIndex(rings[0]);
  const ringM = ringToIndex(rings[1]);
  const ringR = ringToIndex(rings[2]);
  const maxCables = options.maxCables ?? MAX_HISTORICAL_PLUGBOARD_CABLES;
  const maxStops = options.maxStops ?? 25;
  const rotorOrders = options.rotorOrders ?? ALL_HISTORICAL_ROTOR_ORDERS;

  // Build candidate menus from valid crib alignments
  const allAlignments = findCribAlignments(options.ciphertext, options.crib);
  let targetAlignments: CribAlignment[];
  if (
    options.pinnedAlphaOffset !== undefined &&
    options.pinnedAlphaOffset !== null
  ) {
    targetAlignments = allAlignments.filter(
      (a) => a.alphaOffset === options.pinnedAlphaOffset && a.valid,
    );
  } else {
    const valid = allAlignments.filter((a) => a.valid);
    const spaceMatched = valid.filter((a) => a.matchesWordSpacing);
    // If ciphertext has spaces and crib aligns on word boundaries, search those first
    // (still include remaining valid alignments only if no word-boundary matches exist)
    targetAlignments = spaceMatched.length > 0 ? spaceMatched : valid;
  }

  const menus: BombeMenu[] = [];
  for (const al of targetAlignments) {
    const menu = buildBombeMenu(options.ciphertext, options.crib, al.alphaOffset);
    if (menu && menu.edges.length > 0) menus.push(menu);
  }

  // Sort menus by closure strength (strongest loops first!)
  menus.sort(
    (a, b) =>
      b.closureCount - a.closureCount || b.edges.length - a.edges.length,
  );

  const bestMenu = menus[0] ?? null;
  const totalPositions = rotorOrders.length * 17_576 * Math.max(menus.length, 1);

  if (menus.length === 0 || rotorOrders.length === 0) {
    return {
      stops: [],
      positionsTested: 0,
      totalPositions: 0,
      elapsedMs: performance.now() - started,
      status: "FAILURE",
      alignmentsTested: 0,
      bestMenu: null,
    };
  }

  const stops: TuringBombeStop[] = [];
  let positionsTested = 0;
  let rotorOrdersTested = 0;
  let cancelled = false;

  const { yieldNow, close } = createCooperativeYield();

  const emitProgress = (
    status: "STARTED" | "IN_PROGRESS" | "COMPLETE" | "USER_INTERRUPTED",
    order: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId],
    pL: number,
    pM: number,
    pR: number,
  ) => {
    options.onProgress?.({
      positionsTested,
      totalPositions,
      rotorOrdersTested,
      totalRotorOrders: rotorOrders.length,
      currentOrder: order,
      currentPositions: [
        String.fromCharCode(65 + pL),
        String.fromCharCode(65 + pM),
        String.fromCharCode(65 + pR),
      ],
      stopsFound: stops.length,
      elapsedMs: performance.now() - started,
      status,
    });
  };

  try {
    emitProgress("STARTED", rotorOrders[0]!, 0, 0, 0);

    // Pre-compile each menu into fast flat typed arrays
    const compiledMenus = menus.map((menu) => {
      const eCount = menu.edges.length;
      const edgeU = new Uint8Array(eCount);
      const edgeV = new Uint8Array(eCount);
      const edgeStep = new Uint16Array(eCount);
      const adjNeighbor: number[][] = Array.from({ length: 26 }, () => []);
      const adjStep: number[][] = Array.from({ length: 26 }, () => []);
      const degree = new Uint8Array(26);

      for (let i = 0; i < eCount; i++) {
        const e = menu.edges[i]!;
        const u = e.from.charCodeAt(0) - 65;
        const v = e.to.charCodeAt(0) - 65;
        edgeU[i] = u;
        edgeV[i] = v;
        edgeStep[i] = e.stepOffset;
        adjNeighbor[u]!.push(v);
        adjStep[u]!.push(e.stepOffset);
        adjNeighbor[v]!.push(u);
        adjStep[v]!.push(e.stepOffset);
        degree[u] = degree[u]! + 1;
        degree[v] = degree[v]! + 1;
      }

      // Compute connected components and whether each node belongs to a cyclic component
      const visited = new Uint8Array(26);
      const nodeInCycleComp = new Uint8Array(26);
      const menuNodes: number[] = [];

      for (let i = 0; i < 26; i++) {
        if (degree[i]! > 0) menuNodes.push(i);
      }

      for (const n of menuNodes) {
        if (visited[n]) continue;
        const stack = [n];
        const comp: number[] = [];
        visited[n] = 1;
        let degSum = 0;
        while (stack.length > 0) {
          const cur = stack.pop()!;
          comp.push(cur);
          degSum += degree[cur]!;
          for (const nxt of adjNeighbor[cur]!) {
            if (!visited[nxt]) {
              visited[nxt] = 1;
              stack.push(nxt);
            }
          }
        }
        const compEdges = degSum / 2;
        const hasCycle = compEdges >= comp.length;
        if (hasCycle) {
          for (const cn of comp) nodeInCycleComp[cn] = 1;
        }
      }

      // Order menu nodes: cyclic components first, then highest degree
      menuNodes.sort(
        (a, b) =>
          nodeInCycleComp[b]! - nodeInCycleComp[a]! ||
          degree[b]! - degree[a]!,
      );

      return {
        menu,
        cribLen: menu.cribAlpha.length,
        alphaOffset: menu.alphaOffset,
        charOffset: menu.charOffset,
        centralNode: menu.centralLetter.charCodeAt(0) - 65,
        menuNodes,
        nodeInCycleComp,
        adjNeighbor: adjNeighbor.map((a) => new Uint8Array(a)),
        adjStep: adjStep.map((a) => new Uint16Array(a)),
      };
    });

    // Reusable buffers across the entire sweep
    const qA = new Int8Array(32);
    const qB = new Int8Array(32);
    const partnerRoot = new Int8Array(26);

    for (let oIdx = 0; oIdx < rotorOrders.length; oIdx++) {
      const order = rotorOrders[oIdx]!;
      const rL = HISTORICAL_ROTORS[order[0]];
      const rM = HISTORICAL_ROTORS[order[1]];
      const rR = HISTORICAL_ROTORS[order[2]];
      const lFwd = rL.fwd;
      const lInv = rL.inv;
      const mFwd = rM.fwd;
      const mInv = rM.inv;
      const rFwd = rR.fwd;
      const rInv = rR.inv;
      const mNotch = rM.notchIndex;
      const rNotch = rR.notchIndex;

      for (let mIdx = 0; mIdx < compiledMenus.length; mIdx++) {
        const cm = compiledMenus[mIdx]!;
        const cribLen = cm.cribLen;
        const alphaOffset = cm.alphaOffset;
        const sL = new Uint8Array(cribLen);
        const sM = new Uint8Array(cribLen);
        const sR = new Uint8Array(cribLen);
        const stepCache = new Int8Array(cribLen * 26);

        const evalE = (step: number, x: number): number => {
          const idx = step * 26 + x;
          const cached = stepCache[idx]!;
          if (cached !== -1) return cached;

          const sr = sR[step]!;
          const sm = sM[step]!;
          const sl = sL[step]!;

          let t = x + sr;
          if (t >= 26) t -= 26;
          let c = rFwd[t]! - sr;
          if (c < 0) c += 26;

          t = c + sm;
          if (t >= 26) t -= 26;
          c = mFwd[t]! - sm;
          if (c < 0) c += 26;

          t = c + sl;
          if (t >= 26) t -= 26;
          c = lFwd[t]! - sl;
          if (c < 0) c += 26;

          c = refTable[c]!;

          t = c + sl;
          if (t >= 26) t -= 26;
          c = lInv[t]! - sl;
          if (c < 0) c += 26;

          t = c + sm;
          if (t >= 26) t -= 26;
          c = mInv[t]! - sm;
          if (c < 0) c += 26;

          t = c + sr;
          if (t >= 26) t -= 26;
          c = rInv[t]! - sr;
          if (c < 0) c += 26;

          stepCache[idx] = c;
          return c;
        };

        /**
         * Propagate S(startA) = startB across menu edges + diagonal board.
         * Mutates `partner` in place; returns false immediately on any contradiction.
         */
        const propagate = (
          partner: Int8Array,
          startA: number,
          startB: number,
        ): boolean => {
          const pa0 = partner[startA]!;
          if (pa0 !== -1) return pa0 === startB;
          const pb0 = partner[startB]!;
          if (pb0 !== -1) return pb0 === startA;

          partner[startA] = startB;
          partner[startB] = startA;
          let head = 0;
          let tail = 0;
          qA[tail] = startA;
          qB[tail] = startB;
          tail++;
          if (startA !== startB) {
            qA[tail] = startB;
            qB[tail] = startA;
            tail++;
          }

          while (head < tail) {
            const u = qA[head]!;
            const x = qB[head]!;
            head++;

            const neighbors = cm.adjNeighbor[u]!;
            const steps = cm.adjStep[u]!;
            const deg = neighbors.length;
            for (let d = 0; d < deg; d++) {
              const v = neighbors[d]!;
              const y = evalE(steps[d]!, x);
              const pv = partner[v]!;
              if (pv !== -1) {
                if (pv !== y) return false;
                continue;
              }
              const py = partner[y]!;
              if (py !== -1) {
                if (py !== v) return false;
                continue;
              }
              partner[v] = y;
              partner[y] = v;
              qA[tail] = v;
              qB[tail] = y;
              tail++;
              if (v !== y) {
                qA[tail] = y;
                qB[tail] = v;
                tail++;
              }
            }
          }
          return true;
        };

        const countCables = (partner: Int8Array): number => {
          let cables = 0;
          for (let i = 0; i < 26; i++) {
            if (partner[i]! > i) cables++;
          }
          return cables;
        };

        /**
         * Complete any disconnected menu components once the main component is consistent.
         */
        const completeDisconnected = (
          partner: Int8Array,
          depth: number,
        ): Int8Array | null => {
          // Find next unassigned menu node
          let nextNode = -1;
          for (let i = 0; i < cm.menuNodes.length; i++) {
            const node = cm.menuNodes[i]!;
            if (partner[node] === -1) {
              nextNode = node;
              break;
            }
          }
          if (nextNode === -1) {
            return countCables(partner) <= maxCables ? partner : null;
          }
          if (depth > 8) return null;

          // Build candidate order: self-steckered first, then neighbor-self-steckered, then free
          const tried = new Uint8Array(26);
          const candidates: number[] = [];
          const pushCand = (g: number) => {
            if (!tried[g] && partner[g] === -1) {
              tried[g] = 1;
              candidates.push(g);
            }
          };

          pushCand(nextNode);
          const nbrs = cm.adjNeighbor[nextNode]!;
          const stps = cm.adjStep[nextNode]!;
          for (let d = 0; d < nbrs.length; d++) {
            const v = nbrs[d]!;
            if (partner[v] === -1) {
              pushCand(evalE(stps[d]!, v));
            }
          }
          for (let g = 0; g < 26; g++) pushCand(g);

          const scratch = new Int8Array(26);
          for (let c = 0; c < candidates.length; c++) {
            scratch.set(partner);
            if (!propagate(scratch, nextNode, candidates[c]!)) continue;
            if (countCables(scratch) > maxCables) continue;
            const solved = completeDisconnected(scratch, depth + 1);
            if (solved) return solved;
          }
          return null;
        };

        for (let pL = 0; pL < 26; pL++) {
          for (let pM = 0; pM < 26; pM++) {
            for (let pR = 0; pR < 26; pR++) {
              positionsTested++;

              // Advance (pL, pM, pR) by alphaOffset steps (exact Enigma I stepping)
              let curL = pL;
              let curM = pM;
              let curR = pR;
              for (let s = 0; s < alphaOffset; s++) {
                if (curM === mNotch) {
                  curL = curL === 25 ? 0 : curL + 1;
                  curM = curM === 25 ? 0 : curM + 1;
                } else if (curR === rNotch) {
                  curM = curM === 25 ? 0 : curM + 1;
                }
                curR = curR === 25 ? 0 : curR + 1;
              }

              // Record rotor shifts for each step of the crib
              for (let k = 0; k < cribLen; k++) {
                if (curM === mNotch) {
                  curL = curL === 25 ? 0 : curL + 1;
                  curM = curM === 25 ? 0 : curM + 1;
                } else if (curR === rNotch) {
                  curM = curM === 25 ? 0 : curM + 1;
                }
                curR = curR === 25 ? 0 : curR + 1;

                let sl = curL - ringL;
                if (sl < 0) sl += 26;
                let sm = curM - ringM;
                if (sm < 0) sm += 26;
                let sr = curR - ringR;
                if (sr < 0) sr += 26;
                sL[k] = sl;
                sM[k] = sm;
                sR[k] = sr;
              }

              stepCache.fill(-1);

              // Test all 26 hypotheses for S(centralNode) = g
              let bestStopForPos: TuringBombeStop | null = null;

              for (let g = 0; g < 26; g++) {
                partnerRoot.fill(-1);
                if (!propagate(partnerRoot, cm.centralNode, g)) continue;
                if (countCables(partnerRoot) > maxCables) continue;

                const solved = completeDisconnected(partnerRoot, 0);
                if (!solved) continue;

                // Extract plugboard map + stats
                const plugboardSwaps: PlugboardMap = {};
                let deducedLetterCount = 0;
                let cableCount = 0;
                for (let i = 0; i < 26; i++) {
                  const p = solved[i]!;
                  if (p !== -1) {
                    deducedLetterCount++;
                    if (p > i) {
                      const a = String.fromCharCode(65 + i);
                      const b = String.fromCharCode(65 + p);
                      plugboardSwaps[a] = b;
                      plugboardSwaps[b] = a;
                      cableCount++;
                    }
                  }
                }

                const positions: [string, string, string] = [
                  String.fromCharCode(65 + pL),
                  String.fromCharCode(65 + pM),
                  String.fromCharCode(65 + pR),
                ];

                const settings: HistoricalEnigmaSettings = {
                  rotors: order,
                  reflector: reflectorId,
                  positions,
                  rings,
                  plugboardSwaps,
                };

                const decodedMessage = encodeHistoricalMessage(
                  options.ciphertext,
                  settings,
                );
                const score =
                  scorePlaintext(decodedMessage) + deducedLetterCount * 0.6;

                if (!bestStopForPos || score > bestStopForPos.score) {
                  bestStopForPos = {
                    rotorOrder: order,
                    reflector: reflectorId,
                    positions,
                    rings,
                    plugboardSwaps,
                    cableCount,
                    deducedLetterCount,
                    cribAlphaOffset: cm.alphaOffset,
                    cribCharOffset: cm.charOffset,
                    decodedMessage,
                    score,
                    settings,
                  };
                }
              }

              if (bestStopForPos) {
                stops.push(bestStopForPos);
                // Keep stops bounded and ranked by score
                if (stops.length > maxStops * 2) {
                  stops.sort((a, b) => b.score - a.score);
                  stops.length = maxStops;
                }
              }
            }

            // Cooperative time-sliced yield + cancellation check every 26 positions
            const now = performance.now();
            if (now - lastYield >= yieldIntervalMs) {
              lastYield = now;
              if (options.shouldCancel?.()) {
                cancelled = true;
                emitProgress("USER_INTERRUPTED", order, pL, pM, 25);
                break;
              }
              emitProgress("IN_PROGRESS", order, pL, pM, 25);
              await yieldNow();
              if (options.shouldCancel?.()) {
                cancelled = true;
                emitProgress("USER_INTERRUPTED", order, pL, pM, 25);
                break;
              }
            }
          }
          if (cancelled) break;
        }
        if (cancelled) break;
      }

      rotorOrdersTested++;
      if (cancelled) break;
    }

    stops.sort((a, b) => b.score - a.score);
    if (stops.length > maxStops) stops.length = maxStops;

    const finalOrder =
      rotorOrders[Math.min(rotorOrdersTested, rotorOrders.length - 1)]!;
    const status = cancelled
      ? "INTERRUPTED"
      : stops.length > 0
        ? "SUCCESS"
        : "FAILURE";

    if (!cancelled) {
      emitProgress("COMPLETE", finalOrder, 25, 25, 25);
    }

    return {
      stops,
      positionsTested,
      totalPositions,
      elapsedMs: performance.now() - started,
      status,
      alignmentsTested: menus.length,
      bestMenu,
    };
  } finally {
    close();
  }
}
