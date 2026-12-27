import type {
  EnigmaSettings,
  HistoricalEnigmaSettings,
} from "@restless/enigma";

export interface HistoricalScenario {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  plaintext: string;
  settings: HistoricalEnigmaSettings;
  suggestedCrib: string;
  /** Whether the Bombe demo should search all 60 wheel orders by default */
  searchAllOrders?: boolean;
}

export interface LegacyScenario {
  id: string;
  title: string;
  subtitle: string;
  plaintext: string;
  settings: EnigmaSettings;
  suggestedCrib: string;
}

/**
 * Curated Wehrmacht Enigma I scenarios showcasing the real Turing-Welchman Bombe:
 * 6-cable, full WWII 10-cable, double-stepping, 1930 instruction manual, and 60-order sweeps.
 */
export const HISTORICAL_SCENARIOS: HistoricalScenario[] = [
  {
    id: "biscay-6",
    code: "INT-01",
    title: "Biscay Weather (6 cables)",
    subtitle: "I·II·III · UKW-B · 6 Stecker cables · ~80ms break",
    plaintext:
      "WEATHER REPORT BISCAY CLEAR SKIES LIGHT WIND VISIBILITY GOOD",
    settings: {
      rotors: ["I", "II", "III"],
      reflector: "B",
      positions: ["G", "E", "M"],
      rings: ["A", "A", "A"],
      plugboardSwaps: {
        A: "T", T: "A",
        E: "L", L: "E",
        I: "M", M: "I",
        O: "P", P: "O",
        S: "U", U: "S",
        D: "F", F: "D",
      },
    },
    suggestedCrib: "WEATHER REPORT",
  },
  {
    id: "full-ten-cables",
    code: "INT-02",
    title: "Full WWII 10-Cable Stecker",
    subtitle: "All 10 cables from the 2023 commented code · impossible by brute force",
    plaintext:
      "WEATHER REPORT BISCAY CLEAR SKIES LIGHT WIND VISIBILITY GOOD HOLD RADIO SILENCE",
    settings: {
      rotors: ["I", "II", "III"],
      reflector: "B",
      positions: ["R", "K", "W"],
      rings: ["A", "A", "A"],
      plugboardSwaps: {
        A: "T", T: "A",
        E: "L", L: "E",
        I: "M", M: "I",
        O: "P", P: "O",
        S: "U", U: "S",
        D: "F", F: "D",
        H: "J", J: "H",
        C: "R", R: "C",
        B: "N", N: "B",
        K: "Q", Q: "K",
      },
    },
    suggestedCrib: "WEATHER REPORT BISCAY",
  },
  {
    id: "double-step",
    code: "INT-03",
    title: "Double-Step Anomaly",
    subtitle: "Middle rotor double-steps inside the crib at non-zero offset",
    plaintext: "URGENT WEATHER REPORT CLEAR SKIES OVER DOVER HARBOUR",
    settings: {
      rotors: ["I", "II", "III"],
      reflector: "B",
      positions: ["A", "D", "R"],
      rings: ["A", "A", "A"],
      plugboardSwaps: {
        A: "Z", Z: "A",
        E: "R", R: "E",
        T: "O", O: "T",
        N: "S", S: "N",
      },
    },
    suggestedCrib: "WEATHER REPORT CLEAR",
  },
  {
    id: "unknown-wheels",
    code: "INT-04",
    title: "Unknown Wheel Order (60×)",
    subtitle: "Rotors IV·II·V · 6 cables · sweeps all 60 orders of I–V (~4s)",
    plaintext: "WETTERVORHERSAGE BISKAYA KLARER HIMMEL SCHWACHER WIND",
    settings: {
      rotors: ["IV", "II", "V"],
      reflector: "B",
      positions: ["M", "C", "Q"],
      rings: ["A", "A", "A"],
      plugboardSwaps: {
        A: "T", T: "A",
        E: "L", L: "E",
        I: "M", M: "I",
        O: "P", P: "O",
        S: "U", U: "S",
        D: "F", F: "D",
      },
    },
    suggestedCrib: "WETTERVORHERSAGE",
    searchAllOrders: true,
  },
  {
    id: "manual-1930",
    code: "INT-05",
    title: "1930 Enigma Manual Vector",
    subtitle: "Official German Army manual · II·I·III · UKW-A · Rings X-M-V",
    plaintext:
      "FEIND LIQEI NFANT ERIEK OLONN EBEOB AQTET XANFA NGSUE DAUSG ANGBA ERWAL DEXEN DEDRE IKMOS TWAER TSNEU STADT",
    settings: {
      rotors: ["II", "I", "III"],
      reflector: "A",
      positions: ["A", "B", "L"],
      rings: ["X", "M", "V"],
      plugboardSwaps: {
        A: "M", M: "A",
        F: "I", I: "F",
        N: "V", V: "N",
        P: "S", S: "P",
        T: "U", U: "T",
        W: "Z", Z: "W",
      },
    },
    suggestedCrib: "INFANTERIEKOLONNE",
  },
  {
    id: "bletchley-ukwc",
    code: "INT-06",
    title: "Hut 8 Midnight Flash (UKW-C)",
    subtitle: "III·V·I · UKW-C · 8 cables",
    plaintext:
      "HUT EIGHT REQUESTS ALL INTERCEPTS BEFORE MIDNIGHT PRIORITY ALPHA",
    settings: {
      rotors: ["III", "V", "I"],
      reflector: "C",
      positions: ["H", "U", "T"],
      rings: ["A", "A", "A"],
      plugboardSwaps: {
        B: "G", G: "B",
        C: "L", L: "C",
        E: "I", I: "E",
        H: "R", R: "H",
        M: "T", T: "M",
        N: "S", S: "N",
        O: "W", W: "O",
        P: "Y", Y: "P",
      },
    },
    suggestedCrib: "INTERCEPTS BEFORE",
  },
];

/**
 * Legacy 2023 compatibility scenarios (1 plugboard cable, brute-force Bombe).
 */
export const LEGACY_SCENARIOS: LegacyScenario[] = [
  {
    id: "legacy-weather",
    title: "Morning intercept (AAD)",
    subtitle: "Legacy 2023 engine · 1 cable · instant break",
    plaintext: "Weather report clear skies over channel",
    settings: {
      rotor1Position: "A",
      rotor2Position: "A",
      rotor3Position: "D",
      plugboardSwaps: { A: "B", B: "A" },
    },
    suggestedCrib: "WEATHER",
  },
  {
    id: "legacy-bletchley",
    title: "Bletchley memo (CHM)",
    subtitle: "Legacy 2023 engine · 1 cable · ~150ms",
    plaintext: "Meeting at Bletchley Park tomorrow at dawn",
    settings: {
      rotor1Position: "C",
      rotor2Position: "H",
      rotor3Position: "M",
      plugboardSwaps: { S: "T", T: "S" },
    },
    suggestedCrib: "BLETCHLEY",
  },
  {
    id: "legacy-deep",
    title: "Deep sweep (VQZ)",
    subtitle: "Legacy 2023 engine · late rotor key · ~1.5s",
    plaintext: "Storm approaching from west delay all air operations",
    settings: {
      rotor1Position: "V",
      rotor2Position: "Q",
      rotor3Position: "Z",
      plugboardSwaps: { W: "X", X: "W" },
    },
    suggestedCrib: "STORM APPROACHING",
  },
];

/** Backward-compatible export */
export const SCENARIOS = LEGACY_SCENARIOS;
