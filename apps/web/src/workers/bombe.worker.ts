import {
  ALL_HISTORICAL_ROTOR_ORDERS,
  breakEnigma,
  runTuringBombe,
  type BombeProgress,
  type BombeResult,
  type BombeSearchCursor,
  type HistoricalRotorId,
  type ReflectorId,
  type TuringBombeProgress,
  type TuringBombeResult,
} from "@restless/enigma";

export type BombeWorkerIn =
  | {
      type: "start-turing";
      ciphertext: string;
      crib: string;
      reflector: ReflectorId;
      rings: [string, string, string];
      rotorOrder: [HistoricalRotorId, HistoricalRotorId, HistoricalRotorId] | "ALL";
      pinnedAlphaOffset: number | null;
      maxCables: number;
    }
  | {
      type: "start-legacy";
      message: string;
      crib: string;
      resumeFrom?: BombeSearchCursor | null;
    }
  | { type: "cancel" };

export type BombeWorkerOut =
  | { type: "turing-progress"; progress: TuringBombeProgress }
  | { type: "turing-done"; result: TuringBombeResult }
  | { type: "legacy-progress"; progress: BombeProgress }
  | { type: "legacy-done"; result: BombeResult }
  | { type: "error"; message: string };

let cancelFlag = false;

self.onmessage = async (ev: MessageEvent<BombeWorkerIn>) => {
  const data = ev.data;
  if (data.type === "cancel") {
    cancelFlag = true;
    return;
  }

  cancelFlag = false;

  if (data.type === "start-turing") {
    try {
      const rotorOrders =
        data.rotorOrder === "ALL"
          ? ALL_HISTORICAL_ROTOR_ORDERS
          : [data.rotorOrder];

      const result = await runTuringBombe({
        ciphertext: data.ciphertext,
        crib: data.crib,
        reflector: data.reflector,
        rings: data.rings,
        rotorOrders,
        pinnedAlphaOffset: data.pinnedAlphaOffset,
        maxCables: data.maxCables,
        shouldCancel: () => cancelFlag,
        onProgress: (progress) => {
          const msg: BombeWorkerOut = { type: "turing-progress", progress };
          self.postMessage(msg);
        },
      });
      const msg: BombeWorkerOut = { type: "turing-done", result };
      self.postMessage(msg);
    } catch (e) {
      const msg: BombeWorkerOut = {
        type: "error",
        message: e instanceof Error ? e.message : "Turing Bombe failed",
      };
      self.postMessage(msg);
    }
    return;
  }

  if (data.type === "start-legacy") {
    try {
      const result = await breakEnigma({
        message: data.message,
        crib: data.crib,
        resumeFrom: data.resumeFrom ?? null,
        progressEvery: 45_000,
        yieldIntervalMs: 16,
        shouldCancel: () => cancelFlag,
        onProgress: (progress) => {
          const msg: BombeWorkerOut = { type: "legacy-progress", progress };
          self.postMessage(msg);
        },
      });
      const msg: BombeWorkerOut = { type: "legacy-done", result };
      self.postMessage(msg);
    } catch (e) {
      const msg: BombeWorkerOut = {
        type: "error",
        message: e instanceof Error ? e.message : "Legacy Bombe failed",
      };
      self.postMessage(msg);
    }
  }
};

export {};
