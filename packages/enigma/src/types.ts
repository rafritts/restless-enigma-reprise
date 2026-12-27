/** Rotor start position A–Z */
export type RotorPosition = string;

/** Bidirectional plugboard map (both directions stored) */
export type PlugboardMap = Record<string, string>;

/** Supported cipher engine modes */
export type EngineMode = "historical" | "legacy";

/** Authentic Wehrmacht Enigma I / M3 rotors */
export type HistoricalRotorId = "I" | "II" | "III" | "IV" | "V";

/** Authentic Wehrmacht reflectors (Umkehrwalze A, B, C) */
export type ReflectorId = "A" | "B" | "C";

/** Legacy (2023 Restless Enigma) settings */
export interface EnigmaSettings {
  rotor1Position: string;
  rotor2Position: string;
  rotor3Position: string;
  plugboardSwaps: PlugboardMap;
}

/** Authentic Wehrmacht Enigma I settings (up to 10 plugboard cables) */
export interface HistoricalEnigmaSettings {
  /** Left (slow), Middle, Right (fast) rotor wheels */
  rotors: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId];
  /** Umkehrwalze B or C */
  reflector: ReflectorId;
  /** Initial window positions [Left, Middle, Right], A–Z */
  positions: [string, string, string];
  /** Ringstellung (ring offsets) [Left, Middle, Right], A–Z */
  rings: [string, string, string];
  /** Bidirectional plugboard swaps (up to 10 cables) */
  plugboardSwaps: PlugboardMap;
}

/** Complete electrical path of a single keypress through Enigma I */
export interface SignalStepTrace {
  input: string;
  rotorsBefore: [string, string, string];
  rotorsAfter: [string, string, string];
  doubleStepped: boolean;
  afterPlugIn: string;
  afterRightFwd: string;
  afterMiddleFwd: string;
  afterLeftFwd: string;
  afterReflector: string;
  afterLeftBack: string;
  afterMiddleBack: string;
  afterRightBack: string;
  output: string;
}

export interface EncodeWithTraceResult {
  output: string;
  finalPositions: [string, string, string];
  traces: SignalStepTrace[];
  lastTrace: SignalStepTrace | null;
}

export type BombeResultStatus = "SUCCESS" | "FAILURE" | "INTERRUPTED";

/** Where to continue the legacy brute-force scan after a hit or interrupt */
export interface BombeSearchCursor {
  r1: number;
  r2: number;
  r3: number;
  plugIndex: number;
  attemptsSoFar: number;
  matchesFound: number;
  elapsedMsSoFar: number;
}

export interface BombeResult {
  decodedMessage: string;
  settings: EnigmaSettings;
  numberOfAttempts: number;
  elapsedMs: number;
  bombeResultStatus: BombeResultStatus;
  /** 1-based index of this crib hit in the current run chain (0 if none) */
  matchIndex: number;
  /**
   * Cursor for the *next* setting after this result.
   * Present on SUCCESS (continue search) and INTERRUPTED (resume).
   * Absent on FAILURE (space exhausted).
   */
  resumeCursor: BombeSearchCursor | null;
}

export interface BombeProgress {
  numberOfAttempts: number;
  totalSettings: number;
  elapsedMs: number;
  currentSetting: EnigmaSettings;
  status: "STARTED" | "IN_PROGRESS" | "COMPLETE" | "USER_INTERRUPTED";
  matchesFound: number;
}

export type BombeProgressCallback = (progress: BombeProgress) => void;

/** Candidate alignment of a crib under ciphertext */
export interface CribAlignment {
  /** Offset into the alphabetic-only ciphertext stream */
  alphaOffset: number;
  /** Offset into the original ciphertext string */
  charOffset: number;
  /** Aligned alphabetic ciphertext letters */
  cipherAlpha: string;
  /** Aligned alphabetic crib letters */
  cribAlpha: string;
  /** True iff no letter maps to itself (Enigma never self-encrypts) */
  valid: boolean;
  /** Indices within cribAlpha where cipherAlpha[i] === cribAlpha[i] */
  crashIndices: number[];
  /** True if spacing pattern matches ciphertext word boundaries */
  matchesWordSpacing: boolean;
}

/** Single edge in a Turing-Welchman Bombe menu graph */
export interface MenuEdge {
  from: string;
  to: string;
  /** 0-based index within the crib */
  stepOffset: number;
  /** 1-based step count from message start */
  alphaPosition: number;
}

/** Crib-to-ciphertext loop graph (the "menu") */
export interface BombeMenu {
  cribAlpha: string;
  cipherAlpha: string;
  alphaOffset: number;
  charOffset: number;
  nodes: string[];
  edges: MenuEdge[];
  /** Highest-degree letter used as the Bombe's input test register */
  centralLetter: string;
  componentCount: number;
  /** Cyclomatic number (E - V + C): count of independent loops */
  closureCount: number;
  strength: "strong" | "moderate" | "weak";
}

/** A single consistent rotor + plugboard "stop" from the Turing-Welchman Bombe */
export interface TuringBombeStop {
  rotorOrder: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId];
  reflector: ReflectorId;
  positions: [string, string, string];
  rings: [string, string, string];
  plugboardSwaps: PlugboardMap;
  cableCount: number;
  deducedLetterCount: number;
  cribAlphaOffset: number;
  cribCharOffset: number;
  decodedMessage: string;
  /** Language-agnostic + English bigram/IC fitness score (higher = cleaner plaintext) */
  score: number;
  settings: HistoricalEnigmaSettings;
}

export interface TuringBombeProgress {
  positionsTested: number;
  totalPositions: number;
  rotorOrdersTested: number;
  totalRotorOrders: number;
  currentOrder: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId];
  currentPositions: [string, string, string];
  stopsFound: number;
  elapsedMs: number;
  status: "STARTED" | "IN_PROGRESS" | "COMPLETE" | "USER_INTERRUPTED";
}

export type TuringBombeProgressCallback = (progress: TuringBombeProgress) => void;

export interface TuringBombeResult {
  stops: TuringBombeStop[];
  positionsTested: number;
  totalPositions: number;
  elapsedMs: number;
  status: BombeResultStatus;
  alignmentsTested: number;
  bestMenu: BombeMenu | null;
}
