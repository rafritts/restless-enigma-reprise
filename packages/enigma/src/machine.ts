import { getDefaultSettings } from "./defaults";
import { RotorStateMachine } from "./rotor-machine";
import type { EnigmaSettings } from "./types";

function encodeDecode(message: string, userSettings?: EnigmaSettings | null): string {
  const settings = userSettings ?? getDefaultSettings();
  const machine = new RotorStateMachine(settings);
  const upper = message.toUpperCase();
  let out = "";
  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i) - 65;
    if (code >= 0 && code < 26) {
      out += String.fromCharCode(65 + machine.resolveCode(code));
    } else {
      out += upper[i];
    }
  }
  machine.resetSettings();
  return out;
}

/** Encrypt or decrypt using legacy 2023 Restless Enigma (reciprocal). */
export function encodeMessage(
  message: string,
  settings?: EnigmaSettings | null,
): string {
  return encodeDecode(message, settings);
}

export function encodeMessageWithCrib(
  message: string,
  crib: string,
  settings?: EnigmaSettings | null,
): string {
  return encodeDecode(crib + message, settings);
}

export function decodeMessageStripCrib(
  message: string,
  crib: string,
  settings?: EnigmaSettings | null,
): string {
  return encodeDecode(message, settings).replace(crib, "");
}
