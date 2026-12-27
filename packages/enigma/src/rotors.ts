import type { HistoricalRotorId, ReflectorId } from "./types";

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export interface Rotor {
  mappings: readonly string[];
  notch: string;
  /** Fast integer lookup tables (0–25) */
  fwd: Uint8Array;
  inv: Uint8Array;
  notchIndex: number;
}

export interface HistoricalRotorSpec {
  id: HistoricalRotorId;
  name: string;
  year: string;
  wiring: string;
  notch: string;
  notchIndex: number;
  fwd: Uint8Array;
  inv: Uint8Array;
}

export interface HistoricalReflectorSpec {
  id: ReflectorId;
  name: string;
  wiring: string;
  table: Uint8Array;
}

function buildForwardTable(wiring: string): Uint8Array {
  const arr = new Uint8Array(26);
  for (let i = 0; i < 26; i++) {
    arr[i] = wiring.charCodeAt(i) - 65;
  }
  return arr;
}

function buildInverseTable(fwd: Uint8Array): Uint8Array {
  const inv = new Uint8Array(26);
  for (let i = 0; i < 26; i++) {
    inv[fwd[i]!] = i;
  }
  return inv;
}

function makeLegacyRotor(wiring: string, notch: string): Rotor {
  const fwd = buildForwardTable(wiring);
  return {
    mappings: wiring.split(""),
    notch,
    fwd,
    inv: buildInverseTable(fwd),
    notchIndex: notch.charCodeAt(0) - 65,
  };
}

function makeHistoricalRotor(
  id: HistoricalRotorId,
  name: string,
  year: string,
  wiring: string,
  notch: string,
): HistoricalRotorSpec {
  const fwd = buildForwardTable(wiring);
  return {
    id,
    name,
    year,
    wiring,
    notch,
    notchIndex: notch.charCodeAt(0) - 65,
    fwd,
    inv: buildInverseTable(fwd),
  };
}

/** Legacy wirings (exact match to original 2023 Java Restless Enigma) */
export const ROTOR_1: Rotor = makeLegacyRotor("UQBOJHWZIKDVASTELRMPFGNYXC", "Q");
export const ROTOR_2: Rotor = makeLegacyRotor("XUAPIEJKYLTBFZNHVDGCMRWSOQ", "E");
export const ROTOR_3: Rotor = makeLegacyRotor("JZNSAIOCPTHBWXRYFGUMKVEDQL", "V");

/** Authentic UKW-B reflector mapping indexed by A=0 */
export const REFLECTOR: readonly string[] =
  "YRUHQSLDPXNGOKMIEBFZCWVJAT".split("");

export const REFLECTOR_TABLE: Uint8Array = buildForwardTable(
  "YRUHQSLDPXNGOKMIEBFZCWVJAT",
);

/** Authentic Wehrmacht Enigma I / M3 rotors (1930–1938) */
export const HISTORICAL_ROTORS: Record<HistoricalRotorId, HistoricalRotorSpec> = {
  I: makeHistoricalRotor("I", "Rotor I", "1930", "EKMFLGDQVZNTOWYHXUSPAIBRCJ", "Q"),
  II: makeHistoricalRotor("II", "Rotor II", "1930", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "E"),
  III: makeHistoricalRotor("III", "Rotor III", "1930", "BDFHJLCPRTXVZNYEIWGAKMUSQO", "V"),
  IV: makeHistoricalRotor("IV", "Rotor IV", "1938", "ESOVPZJAYQUIRHXLNFTGKDCMWB", "J"),
  V: makeHistoricalRotor("V", "Rotor V", "1938", "VZBRGITYUPSDNHLXAWMJQOFECK", "Z"),
};

export const HISTORICAL_ROTOR_IDS: readonly HistoricalRotorId[] = [
  "I",
  "II",
  "III",
  "IV",
  "V",
];

/** Authentic Wehrmacht reflectors UKW-A (1930), UKW-B (1937), and UKW-C (1940) */
export const HISTORICAL_REFLECTORS: Record<ReflectorId, HistoricalReflectorSpec> = {
  A: {
    id: "A",
    name: "UKW-A",
    wiring: "EJMZALYXVBWFCRQUONTSPIKHGD",
    table: buildForwardTable("EJMZALYXVBWFCRQUONTSPIKHGD"),
  },
  B: {
    id: "B",
    name: "UKW-B",
    wiring: "YRUHQSLDPXNGOKMIEBFZCWVJAT",
    table: buildForwardTable("YRUHQSLDPXNGOKMIEBFZCWVJAT"),
  },
  C: {
    id: "C",
    name: "UKW-C",
    wiring: "FVPJIAOYEDRZXWGCTKUQSBNMHL",
    table: buildForwardTable("FVPJIAOYEDRZXWGCTKUQSBNMHL"),
  },
};

/** All 60 ordered triples of 3 distinct rotors chosen from I–V */
export const ALL_HISTORICAL_ROTOR_ORDERS: readonly [
  HistoricalRotorId,
  HistoricalRotorId,
  HistoricalRotorId,
][] = (() => {
  const orders: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId][] = [];
  for (const l of HISTORICAL_ROTOR_IDS) {
    for (const m of HISTORICAL_ROTOR_IDS) {
      if (m === l) continue;
      for (const r of HISTORICAL_ROTOR_IDS) {
        if (r === l || r === m) continue;
        orders.push([l, m, r]);
      }
    }
  }
  return orders;
})();
