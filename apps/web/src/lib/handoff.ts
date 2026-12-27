import type {
  EngineMode,
  EnigmaSettings,
  HistoricalEnigmaSettings,
} from "@restless/enigma";

const TO_BOMBE_KEY = "restless-enigma-handoff-bombe-v3";
const TO_ENIGMA_KEY = "restless-enigma-handoff-enigma-v3";

export interface BombeHandoffPayload {
  mode: EngineMode;
  ciphertext: string;
  suggestedCrib?: string;
  historicalSettings?: HistoricalEnigmaSettings;
  legacySettings?: EnigmaSettings;
  createdAt: number;
}

export interface EnigmaHandoffPayload {
  mode: EngineMode;
  message: string;
  historicalSettings?: HistoricalEnigmaSettings;
  legacySettings?: EnigmaSettings;
  createdAt: number;
}

export function saveBombeHandoff(
  payload: Omit<BombeHandoffPayload, "createdAt">,
) {
  if (typeof window === "undefined") return;
  const full: BombeHandoffPayload = { ...payload, createdAt: Date.now() };
  sessionStorage.setItem(TO_BOMBE_KEY, JSON.stringify(full));
}

export function loadBombeHandoff(): BombeHandoffPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(TO_BOMBE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BombeHandoffPayload;
  } catch {
    return null;
  }
}

export function clearBombeHandoff() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(TO_BOMBE_KEY);
}

export function saveEnigmaHandoff(
  payload: Omit<EnigmaHandoffPayload, "createdAt">,
) {
  if (typeof window === "undefined") return;
  const full: EnigmaHandoffPayload = { ...payload, createdAt: Date.now() };
  sessionStorage.setItem(TO_ENIGMA_KEY, JSON.stringify(full));
}

export function loadEnigmaHandoff(): EnigmaHandoffPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(TO_ENIGMA_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EnigmaHandoffPayload;
  } catch {
    return null;
  }
}

export function clearEnigmaHandoff() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(TO_ENIGMA_KEY);
}
