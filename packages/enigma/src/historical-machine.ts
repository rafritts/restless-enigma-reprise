import {
  HISTORICAL_REFLECTORS,
  HISTORICAL_ROTORS,
  type HistoricalReflectorSpec,
  type HistoricalRotorSpec,
} from "./rotors";
import { getDefaultHistoricalSettings } from "./defaults";
import { normalizePlugboard, plugboardToTable } from "./plugboard";
import type {
  EncodeWithTraceResult,
  HistoricalEnigmaSettings,
  SignalStepTrace,
} from "./types";

function toIndex(ch: string | undefined): number {
  if (!ch) return 0;
  const code = ch.toUpperCase().charCodeAt(0) - 65;
  return code >= 0 && code < 26 ? code : 0;
}

function fromIndex(i: number): string {
  return String.fromCharCode(65 + i);
}

/**
 * Authentic Wehrmacht Enigma I / M3 electro-mechanical simulator.
 * - Pre-encrypt stepping with genuine middle-rotor double-stepping anomaly
 * - Rotors I–V, Reflectors UKW-B & UKW-C, Ringstellung (A–Z)
 * - Right-to-left forward path (Plugboard -> R -> M -> L -> UKW -> L^-1 -> M^-1 -> R^-1 -> Plugboard)
 * - Up to 10 Steckerbrett plugboard cables
 */
export class HistoricalEnigmaMachine {
  private readonly rotorL: HistoricalRotorSpec;
  private readonly rotorM: HistoricalRotorSpec;
  private readonly rotorR: HistoricalRotorSpec;
  private readonly reflector: HistoricalReflectorSpec;
  private readonly plugTable: Uint8Array;

  private readonly startPos: [number, number, number];
  private readonly rings: [number, number, number];
  private posL: number;
  private posM: number;
  private posR: number;

  constructor(settings: HistoricalEnigmaSettings) {
    this.rotorL = HISTORICAL_ROTORS[settings.rotors[0]];
    this.rotorM = HISTORICAL_ROTORS[settings.rotors[1]];
    this.rotorR = HISTORICAL_ROTORS[settings.rotors[2]];
    this.reflector = HISTORICAL_REFLECTORS[settings.reflector];
    this.plugTable = plugboardToTable(normalizePlugboard(settings.plugboardSwaps));

    this.startPos = [
      toIndex(settings.positions[0]),
      toIndex(settings.positions[1]),
      toIndex(settings.positions[2]),
    ];
    this.rings = [
      toIndex(settings.rings[0]),
      toIndex(settings.rings[1]),
      toIndex(settings.rings[2]),
    ];
    this.posL = this.startPos[0];
    this.posM = this.startPos[1];
    this.posR = this.startPos[2];
  }

  reset(): void {
    this.posL = this.startPos[0];
    this.posM = this.startPos[1];
    this.posR = this.startPos[2];
  }

  getPositions(): [string, string, string] {
    return [fromIndex(this.posL), fromIndex(this.posM), fromIndex(this.posR)];
  }

  /** Step rotors once before keypress; returns true if middle rotor double-stepped. */
  private stepRotors(): boolean {
    const middleAtNotch = this.posM === this.rotorM.notchIndex;
    const rightAtNotch = this.posR === this.rotorR.notchIndex;
    let doubleStepped = false;

    if (middleAtNotch) {
      this.posL = this.posL === 25 ? 0 : this.posL + 1;
      this.posM = this.posM === 25 ? 0 : this.posM + 1;
      doubleStepped = true;
    } else if (rightAtNotch) {
      this.posM = this.posM === 25 ? 0 : this.posM + 1;
    }
    this.posR = this.posR === 25 ? 0 : this.posR + 1;
    return doubleStepped;
  }

  resolveCode(code: number): number {
    this.stepRotors();

    const sR = (this.posR - this.rings[2] + 26) % 26;
    const sM = (this.posM - this.rings[1] + 26) % 26;
    const sL = (this.posL - this.rings[0] + 26) % 26;

    let c = this.plugTable[code]!;
    c = (this.rotorR.fwd[(c + sR) % 26]! - sR + 26) % 26;
    c = (this.rotorM.fwd[(c + sM) % 26]! - sM + 26) % 26;
    c = (this.rotorL.fwd[(c + sL) % 26]! - sL + 26) % 26;
    c = this.reflector.table[c]!;
    c = (this.rotorL.inv[(c + sL) % 26]! - sL + 26) % 26;
    c = (this.rotorM.inv[(c + sM) % 26]! - sM + 26) % 26;
    c = (this.rotorR.inv[(c + sR) % 26]! - sR + 26) % 26;
    return this.plugTable[c]!;
  }

  resolveCharacterWithTrace(input: string): SignalStepTrace {
    const upper = input.toUpperCase();
    const code = upper.charCodeAt(0) - 65;
    const rotorsBefore = this.getPositions();
    const doubleStepped = this.stepRotors();
    const rotorsAfter = this.getPositions();

    const sR = (this.posR - this.rings[2] + 26) % 26;
    const sM = (this.posM - this.rings[1] + 26) % 26;
    const sL = (this.posL - this.rings[0] + 26) % 26;

    const pIn = this.plugTable[code]!;
    const rFwd = (this.rotorR.fwd[(pIn + sR) % 26]! - sR + 26) % 26;
    const mFwd = (this.rotorM.fwd[(rFwd + sM) % 26]! - sM + 26) % 26;
    const lFwd = (this.rotorL.fwd[(mFwd + sL) % 26]! - sL + 26) % 26;
    const ref = this.reflector.table[lFwd]!;
    const lBack = (this.rotorL.inv[(ref + sL) % 26]! - sL + 26) % 26;
    const mBack = (this.rotorM.inv[(lBack + sM) % 26]! - sM + 26) % 26;
    const rBack = (this.rotorR.inv[(mBack + sR) % 26]! - sR + 26) % 26;
    const out = this.plugTable[rBack]!;

    return {
      input: upper,
      rotorsBefore,
      rotorsAfter,
      doubleStepped,
      afterPlugIn: fromIndex(pIn),
      afterRightFwd: fromIndex(rFwd),
      afterMiddleFwd: fromIndex(mFwd),
      afterLeftFwd: fromIndex(lFwd),
      afterReflector: fromIndex(ref),
      afterLeftBack: fromIndex(lBack),
      afterMiddleBack: fromIndex(mBack),
      afterRightBack: fromIndex(rBack),
      output: fromIndex(out),
    };
  }
}

/** Encrypt or decrypt using authentic Wehrmacht Enigma I (reciprocal). */
export function encodeHistoricalMessage(
  message: string,
  userSettings?: HistoricalEnigmaSettings | null,
): string {
  const settings = userSettings ?? getDefaultHistoricalSettings();
  const machine = new HistoricalEnigmaMachine(settings);
  const upper = message.toUpperCase();
  let out = "";
  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i) - 65;
    if (code >= 0 && code < 26) {
      out += fromIndex(machine.resolveCode(code));
    } else {
      out += upper[i];
    }
  }
  return out;
}

/** Encrypt/decrypt and return full per-letter electrical trace + final rotor positions. */
export function encodeHistoricalWithTrace(
  message: string,
  userSettings?: HistoricalEnigmaSettings | null,
): EncodeWithTraceResult {
  const settings = userSettings ?? getDefaultHistoricalSettings();
  const machine = new HistoricalEnigmaMachine(settings);
  const upper = message.toUpperCase();
  const traces: SignalStepTrace[] = [];
  let output = "";

  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i) - 65;
    if (code >= 0 && code < 26) {
      const trace = machine.resolveCharacterWithTrace(upper[i]!);
      traces.push(trace);
      output += trace.output;
    } else {
      output += upper[i];
    }
  }

  return {
    output,
    finalPositions: machine.getPositions(),
    traces,
    lastTrace: traces.length > 0 ? traces[traces.length - 1]! : null,
  };
}
