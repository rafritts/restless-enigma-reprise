import type { EnigmaSettings, HistoricalEnigmaSettings } from "./types";

/** Known-plaintext prefix used by the original 2023 demo Bombe */
export const DEFAULT_CRIB = "LNXLWSOSBQ ";

/** Max plugboard cables explored by the Legacy brute-force Bombe (1 cable = demo-scale). */
export const MAX_PLUGBOARD_CABLES = 1;

/** Authentic WWII Enigma I Steckerbrett cable limit (10 pairs = 20 steckered letters). */
export const MAX_HISTORICAL_PLUGBOARD_CABLES = 10;

/**
 * Legacy demo defaults (1 plugboard cable to match the brute-force search space).
 */
export function getDefaultSettings(): EnigmaSettings {
  return {
    rotor1Position: "G",
    rotor2Position: "E",
    rotor3Position: "M",
    plugboardSwaps: {
      A: "T",
      T: "A",
    },
  };
}

/**
 * Historical Wehrmacht Enigma I defaults — restores the 10 cables that were
 * commented out in the 2023 Java DefaultEnigmaSettings because brute force
 * couldn't crack them (our Turing-Welchman Bombe cracks all 10 in milliseconds).
 */
export function getDefaultHistoricalSettings(): HistoricalEnigmaSettings {
  return {
    rotors: ["I", "II", "III"],
    reflector: "B",
    positions: ["G", "E", "M"],
    rings: ["A", "A", "A"],
    plugboardSwaps: {
      A: "T",
      T: "A",
      E: "L",
      L: "E",
      I: "M",
      M: "I",
      O: "P",
      P: "O",
      S: "U",
      U: "S",
      D: "F",
      F: "D",
    },
  };
}
