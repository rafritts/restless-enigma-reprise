export type {
  BombeMenu,
  BombeProgress,
  BombeProgressCallback,
  BombeResult,
  BombeResultStatus,
  BombeSearchCursor,
  CribAlignment,
  EncodeWithTraceResult,
  EngineMode,
  EnigmaSettings,
  HistoricalEnigmaSettings,
  HistoricalRotorId,
  MenuEdge,
  PlugboardMap,
  ReflectorId,
  RotorPosition,
  SignalStepTrace,
  TuringBombeProgress,
  TuringBombeProgressCallback,
  TuringBombeResult,
  TuringBombeStop,
} from "./types";

export {
  DEFAULT_CRIB,
  getDefaultHistoricalSettings,
  getDefaultSettings,
  MAX_HISTORICAL_PLUGBOARD_CABLES,
  MAX_PLUGBOARD_CABLES,
} from "./defaults";

export {
  applyPlugboard,
  generatePlugboardSettings,
  generatePlugboardTables,
  normalizePlugboard,
  plugboardPairs,
  plugboardToTable,
  totalBombeSettings,
} from "./plugboard";

export {
  decodeMessageStripCrib,
  encodeMessage,
  encodeMessageWithCrib,
} from "./machine";

export {
  encodeHistoricalMessage,
  encodeHistoricalWithTrace,
  HistoricalEnigmaMachine,
} from "./historical-machine";

export { advanceCursor, breakEnigma } from "./bombe";
export type { BombeOptions } from "./bombe";

export {
  buildBombeMenu,
  findCribAlignments,
  runTuringBombe,
  scorePlaintext,
} from "./turing-bombe";
export type { TuringBombeOptions } from "./turing-bombe";

export { RotorStateMachine } from "./rotor-machine";
export {
  ALL_HISTORICAL_ROTOR_ORDERS,
  ALPHABET,
  HISTORICAL_REFLECTORS,
  HISTORICAL_ROTOR_IDS,
  HISTORICAL_ROTORS,
  REFLECTOR,
  REFLECTOR_TABLE,
  ROTOR_1,
  ROTOR_2,
  ROTOR_3,
} from "./rotors";
export type {
  HistoricalReflectorSpec,
  HistoricalRotorSpec,
  Rotor,
} from "./rotors";
