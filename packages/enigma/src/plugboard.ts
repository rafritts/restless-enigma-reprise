import { MAX_PLUGBOARD_CABLES } from "./defaults";
import type { PlugboardMap } from "./types";
import { ALPHABET } from "./rotors";

/** Ensure both directions of every cable exist, with no conflicting endpoints. */
export function normalizePlugboard(swaps: PlugboardMap): PlugboardMap {
  const result: PlugboardMap = {};
  for (const [from, to] of Object.entries(swaps)) {
    const a = from.toUpperCase();
    const b = to.toUpperCase();
    if (a.length !== 1 || b.length !== 1) continue;
    const ca = a.charCodeAt(0);
    const cb = b.charCodeAt(0);
    if (ca < 65 || ca > 90 || cb < 65 || cb > 90) continue;
    if (a === b) continue;
    if (result[a] === b && result[b] === a) continue;
    // Remove stale pairings if either endpoint was previously mapped
    const prevA = result[a];
    if (prevA) {
      delete result[prevA];
      delete result[a];
    }
    const prevB = result[b];
    if (prevB) {
      delete result[prevB];
      delete result[b];
    }
    result[a] = b;
    result[b] = a;
  }
  return result;
}

/** Build a 26-byte lookup table for O(1) numeric plugboard lookup. */
export function plugboardToTable(swaps: PlugboardMap): Uint8Array {
  const table = new Uint8Array(26);
  for (let i = 0; i < 26; i++) table[i] = i;
  const norm = normalizePlugboard(swaps);
  for (const [from, to] of Object.entries(norm)) {
    table[from.charCodeAt(0) - 65] = to.charCodeAt(0) - 65;
  }
  return table;
}

/** Extract sorted unique pairs [A, B] (A < B) from a plugboard map. */
export function plugboardPairs(swaps: PlugboardMap): [string, string][] {
  const norm = normalizePlugboard(swaps);
  const pairs: [string, string][] = [];
  for (const [a, b] of Object.entries(norm)) {
    if (a < b) pairs.push([a, b]);
  }
  pairs.sort((x, y) => x[0].localeCompare(y[0]));
  return pairs;
}

export function applyPlugboard(char: string, swaps: PlugboardMap): string {
  return swaps[char] ?? char;
}

/** All letter pairs for 1 cable (unordered combinations). */
function generateLetterPairs(): [string, string][] {
  const pairs: [string, string][] = [];
  for (let i = 0; i < ALPHABET.length; i++) {
    for (let j = i + 1; j < ALPHABET.length; j++) {
      pairs.push([ALPHABET[i]!, ALPHABET[j]!]);
    }
  }
  return pairs;
}

function combinePairs(
  allPairs: [string, string][],
  numCables: number,
  start: number,
  current: PlugboardMap,
): PlugboardMap[] {
  if (numCables === 0) {
    return [{ ...current }];
  }

  const combinations: PlugboardMap[] = [];
  for (let i = start; i <= allPairs.length - numCables; i++) {
    const pair = allPairs[i]!;
    if (current[pair[0]] || current[pair[1]]) continue;
    const next: PlugboardMap = { ...current, [pair[0]]: pair[1], [pair[1]]: pair[0] };
    combinations.push(...combinePairs(allPairs, numCables - 1, i + 1, next));
  }
  return combinations;
}

let cache: PlugboardMap[] | null = null;
let tableCache: Uint8Array[] | null = null;

/**
 * All plugboard maps with 0..MAX_PLUGBOARD_CABLES cables.
 * Includes the empty board so messages encrypted without a cable still break.
 */
export function generatePlugboardSettings(): PlugboardMap[] {
  if (cache) return cache;
  const allPairs = generateLetterPairs();
  const all: PlugboardMap[] = [{}];
  for (let n = 1; n <= MAX_PLUGBOARD_CABLES; n++) {
    all.push(
      ...combinePairs(allPairs, n, 0, {}).filter(
        (m) => Object.keys(m).length === n * 2,
      ),
    );
  }
  cache = all;
  return cache;
}

/** Precomputed 26-byte lookup tables parallel to generatePlugboardSettings(). */
export function generatePlugboardTables(): Uint8Array[] {
  if (tableCache) return tableCache;
  tableCache = generatePlugboardSettings().map(plugboardToTable);
  return tableCache;
}

/** Total legacy Bombe search space size (rotor positions × plugboards). */
export function totalBombeSettings(): number {
  return 26 * 26 * 26 * generatePlugboardSettings().length;
}
