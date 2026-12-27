import { describe, expect, it } from "vitest";
import {
  ALL_HISTORICAL_ROTOR_ORDERS,
  buildBombeMenu,
  encodeHistoricalMessage,
  encodeHistoricalWithTrace,
  findCribAlignments,
  getDefaultHistoricalSettings,
  HISTORICAL_REFLECTORS,
  HISTORICAL_ROTORS,
  runTuringBombe,
  type HistoricalEnigmaSettings,
} from "./index";

describe("Historical Wehrmacht Enigma I", () => {
  it("has valid 26-letter rotor wirings and fixed-point-free reflectors", () => {
    for (const rotor of Object.values(HISTORICAL_ROTORS)) {
      expect(rotor.wiring).toHaveLength(26);
      expect(new Set(rotor.wiring.split("")).size).toBe(26);
      for (let i = 0; i < 26; i++) {
        expect(rotor.inv[rotor.fwd[i]!]).toBe(i);
      }
    }
    for (const ref of Object.values(HISTORICAL_REFLECTORS)) {
      expect(ref.wiring).toHaveLength(26);
      for (let i = 0; i < 26; i++) {
        expect(ref.table[i]).not.toBe(i);
        expect(ref.table[ref.table[i]!]).toBe(i);
      }
    }
  });

  it("matches canonical Enigma I reference vector (AAAAA -> BDZGO)", () => {
    const settings: HistoricalEnigmaSettings = {
      rotors: ["I", "II", "III"],
      reflector: "B",
      positions: ["A", "A", "A"],
      rings: ["A", "A", "A"],
      plugboardSwaps: {},
    };
    expect(encodeHistoricalMessage("AAAAA", settings)).toBe("BDZGO");
    expect(encodeHistoricalMessage("BDZGO", settings)).toBe("AAAAA");
  });

  it("matches the 1930 Enigma Instruction Manual official test message", () => {
    // Official German Enigma I manual vector (1930):
    // Rotors II-I-III, Reflector UKW-A, Rings 24-13-22 (X-M-V), Start A-B-L, Plugs AM FI NV PS TU WZ
    const settings: HistoricalEnigmaSettings = {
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
    };
    const cipher =
      "GCDSE AHUGW TQGRK VLFGX UCALX VYMIG MMNMF DXTGN VHVRM MEVOU YFZSL RHDRR XFJWC FHUHM UNZEF RDISI KBGPM YVXUZ";
    const expected =
      "FEIND LIQEI NFANT ERIEK OLONN EBEOB AQTET XANFA NGSUE DAUSG ANGBA ERWAL DEXEN DEDRE IKMOS TWAER TSNEU STADT";
    expect(encodeHistoricalMessage(cipher, settings)).toBe(expected);
  });

  it("reproduces the mechanical middle-rotor double-stepping anomaly (ADU -> ADV -> AEW -> BFX)", () => {
    const settings: HistoricalEnigmaSettings = {
      rotors: ["I", "II", "III"],
      reflector: "B",
      positions: ["A", "D", "U"],
      rings: ["A", "A", "A"],
      plugboardSwaps: {},
    };
    const { traces, finalPositions } = encodeHistoricalWithTrace("AAAA", settings);
    expect(traces.map((t) => t.rotorsAfter.join(""))).toEqual([
      "ADV",
      "AEW",
      "BFX",
      "BFY",
    ]);
    expect(traces[2]!.doubleStepped).toBe(true);
    expect(finalPositions).toEqual(["B", "F", "Y"]);
  });

  it("is strictly reciprocal and never self-encrypts with 10 plugboard cables on UKW-C", () => {
    const settings: HistoricalEnigmaSettings = {
      rotors: ["IV", "V", "II"],
      reflector: "C",
      positions: ["Q", "M", "Z"],
      rings: ["C", "K", "R"],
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
    };
    const plain = "WEATHER REPORT BISCAY CLEAR SKIES LIGHT WIND VISIBILITY GOOD OVER CHANNEL";
    const cipher = encodeHistoricalMessage(plain, settings);
    expect(encodeHistoricalMessage(cipher, settings)).toBe(plain);
    for (let i = 0; i < plain.length; i++) {
      if (/[A-Z]/.test(plain[i]!)) {
        expect(cipher[i]).not.toBe(plain[i]);
      }
    }
  });
});

describe("Turing-Welchman Bombe (Menu + Diagonal Board)", () => {
  it("eliminates self-encrypting crash offsets and counts menu closures", () => {
    const settings = getDefaultHistoricalSettings();
    const plain = "WEATHER REPORT BISCAY CLEAR SKIES LIGHT WIND";
    const cipher = encodeHistoricalMessage(plain, settings);

    const alignments = findCribAlignments(cipher, "WEATHER REPORT");
    expect(alignments.length).toBeGreaterThan(10);
    // Offset 0 MUST be valid (zero crashes) and match word spacing
    expect(alignments[0]!.valid).toBe(true);
    expect(alignments[0]!.matchesWordSpacing).toBe(true);

    const menu = buildBombeMenu(cipher, "WEATHER REPORT", 0);
    expect(menu).not.toBeNull();
    expect(menu!.edges.length).toBe(13);
    expect(menu!.closureCount).toBeGreaterThanOrEqual(1);
  });

  it("breaks a 6-cable Enigma I message on known rotor order in milliseconds", async () => {
    const settings = getDefaultHistoricalSettings(); // 6 cables, GEM, I-II-III
    const plain = "WEATHER REPORT BISCAY CLEAR SKIES LIGHT WIND VISIBILITY GOOD";
    const cipher = encodeHistoricalMessage(plain, settings);

    const result = await runTuringBombe({
      ciphertext: cipher,
      crib: "WEATHER REPORT",
      rotorOrders: [["I", "II", "III"]],
      reflector: "B",
    });

    expect(result.status).toBe("SUCCESS");
    expect(result.stops.length).toBeGreaterThan(0);
    const top = result.stops[0]!;
    expect(top.positions).toEqual(["G", "E", "M"]);
    expect(top.decodedMessage).toContain("WEATHER REPORT");
    expect(result.elapsedMs).toBeLessThan(3000);
  });

  it("breaks a full WWII 10-cable Enigma I message recovering exact rotor key", async () => {
    // All 10 cables from the original 2023 Java DefaultEnigmaSettings comments!
    const settings: HistoricalEnigmaSettings = {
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
    };
    const plain =
      "WEATHER REPORT BISCAY CLEAR SKIES LIGHT WIND VISIBILITY GOOD HOLD RADIO SILENCE";
    const cipher = encodeHistoricalMessage(plain, settings);

    const result = await runTuringBombe({
      ciphertext: cipher,
      crib: "WEATHER REPORT BISCAY",
      rotorOrders: [["I", "II", "III"]],
      reflector: "B",
    });

    expect(result.status).toBe("SUCCESS");
    const hit = result.stops.find((s) => s.positions.join("") === "RKW");
    expect(hit).toBeDefined();
    expect(hit!.decodedMessage).toContain("WEATHER REPORT BISCAY");
    // Top-ranked stop should be the real key
    expect(result.stops[0]!.positions).toEqual(["R", "K", "W"]);
  });

  it("breaks a message when double-stepping occurs inside the crib at a non-zero offset", async () => {
    const settings: HistoricalEnigmaSettings = {
      rotors: ["I", "II", "III"],
      reflector: "B",
      positions: ["A", "D", "R"], // double-steps at char 5-6 right inside crib!
      rings: ["A", "A", "A"],
      plugboardSwaps: {
        A: "Z", Z: "A",
        E: "R", R: "E",
        T: "O", O: "T",
        N: "S", S: "N",
      },
    };
    const plain = "URGENT WEATHER REPORT CLEAR SKIES OVER DOVER HARBOUR";
    const cipher = encodeHistoricalMessage(plain, settings);

    const result = await runTuringBombe({
      ciphertext: cipher,
      crib: "WEATHER REPORT CLEAR",
      rotorOrders: [["I", "II", "III"]],
      reflector: "B",
    });

    expect(result.status).toBe("SUCCESS");
    expect(result.stops[0]!.positions).toEqual(["A", "D", "R"]);
    expect(result.stops[0]!.decodedMessage).toContain("WEATHER REPORT CLEAR");
  });

  it("discovers unknown rotor order across all 60 wheel orders with 6 cables", async () => {
    const settings: HistoricalEnigmaSettings = {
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
    };
    const plain = "WETTERVORHERSAGE BISKAYA KLARER HIMMEL SCHWACHER WIND";
    const cipher = encodeHistoricalMessage(plain, settings);

    const result = await runTuringBombe({
      ciphertext: cipher,
      crib: "WETTERVORHERSAGE",
      rotorOrders: ALL_HISTORICAL_ROTOR_ORDERS,
      reflector: "B",
    });

    expect(result.status).toBe("SUCCESS");
    const hit = result.stops.find(
      (s) =>
        s.rotorOrder.join("-") === "IV-II-V" &&
        s.positions.join("") === "MCQ",
    );
    expect(hit).toBeDefined();
    expect(result.stops[0]!.rotorOrder).toEqual(["IV", "II", "V"]);
    expect(result.stops[0]!.positions).toEqual(["M", "C", "Q"]);
  }, 30_000);
});
