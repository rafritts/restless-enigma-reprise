import { REFLECTOR_TABLE, ROTOR_1, ROTOR_2, ROTOR_3, type Rotor } from "./rotors";
import { normalizePlugboard, plugboardToTable } from "./plugboard";
import type { EnigmaSettings } from "./types";

/**
 * Legacy 2023 Restless Enigma state machine (exact test-vector compatibility),
 * accelerated with O(1) Uint8Array forward/inverse rotor tables.
 */
export class RotorStateMachine {
  private readonly rotor1: Rotor = ROTOR_1;
  private readonly rotor2: Rotor = ROTOR_2;
  private readonly rotor3: Rotor = ROTOR_3;
  private readonly settings: EnigmaSettings;
  private readonly plugTable: Uint8Array;
  private rotor1offset: number;
  private rotor2offset: number;
  private rotor3offset: number;

  constructor(settings: EnigmaSettings) {
    const normalized = normalizePlugboard(settings.plugboardSwaps);
    this.settings = {
      rotor1Position: (settings.rotor1Position || "A").toUpperCase(),
      rotor2Position: (settings.rotor2Position || "A").toUpperCase(),
      rotor3Position: (settings.rotor3Position || "A").toUpperCase(),
      plugboardSwaps: normalized,
    };
    this.plugTable = plugboardToTable(normalized);
    this.rotor1offset = 0;
    this.rotor2offset = 0;
    this.rotor3offset = 0;
    this.calibrateOffsets();
  }

  resetSettings(): void {
    this.calibrateOffsets();
  }

  getPositions(): [string, string, string] {
    return [
      String.fromCharCode(65 + this.rotor1offset),
      String.fromCharCode(65 + this.rotor2offset),
      String.fromCharCode(65 + this.rotor3offset),
    ];
  }

  resolveCode(code: number): number {
    const p = this.plugTable[code]!;
    let t = p + this.rotor1offset;
    if (t >= 26) t -= 26;
    const f1 = this.rotor1.fwd[t]!;

    t = f1 + this.rotor2offset;
    if (t >= 26) t -= 26;
    const f2 = this.rotor2.fwd[t]!;

    t = f2 + this.rotor3offset;
    if (t >= 26) t -= 26;
    const f3 = this.rotor3.fwd[t]!;

    const ref = REFLECTOR_TABLE[f3]!;

    t = this.rotor3.inv[ref]! - this.rotor3offset;
    if (t < 0) t += 26;
    const b3 = t;

    t = this.rotor2.inv[b3]! - this.rotor2offset;
    if (t < 0) t += 26;
    const b2 = t;

    t = this.rotor1.inv[b2]! - this.rotor1offset;
    if (t < 0) t += 26;
    const b1 = t;

    const out = this.plugTable[b1]!;
    this.rotateRotors();
    return out;
  }

  resolveCharacter(input: string): string {
    const code = input.toUpperCase().charCodeAt(0) - 65;
    if (code < 0 || code > 25) return input;
    return String.fromCharCode(65 + this.resolveCode(code));
  }

  private rotateRotors(): void {
    this.rotor3offset = this.rotor3offset === 25 ? 0 : this.rotor3offset + 1;
    if (this.rotor3offset === this.rotor3.notchIndex) {
      this.rotor2offset = this.rotor2offset === 25 ? 0 : this.rotor2offset + 1;
      if (this.rotor2offset === this.rotor2.notchIndex) {
        this.rotor1offset = this.rotor1offset === 25 ? 0 : this.rotor1offset + 1;
      }
    }
  }

  private calibrateOffsets(): void {
    this.rotor1offset =
      ((this.settings.rotor1Position.charCodeAt(0) - 65) % 26 + 26) % 26;
    this.rotor2offset =
      ((this.settings.rotor2Position.charCodeAt(0) - 65) % 26 + 26) % 26;
    this.rotor3offset =
      ((this.settings.rotor3Position.charCodeAt(0) - 65) % 26 + 26) % 26;
  }
}
