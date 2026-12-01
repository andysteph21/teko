import { describe, expect, it } from "vitest";
import {
  compassDirection,
  composeHint,
  MAX_REFERENCE_M,
  referenceOffset,
  referenceText,
  roundedDistanceText,
} from "./reference";

const MARKET = { lon: 9.45, lat: 0.39 };
// ~1 m de latitude ≈ 0,000009°
const north = (m: number) => ({ lon: MARKET.lon, lat: MARKET.lat + m * 0.000009 });
const east = (m: number) => ({ lon: MARKET.lon + m * 0.000009, lat: MARKET.lat });

describe("compassDirection", () => {
  it("découpe en huit secteurs centrés", () => {
    expect(compassDirection(0)).toBe("au nord");
    expect(compassDirection(22)).toBe("au nord");
    expect(compassDirection(23)).toBe("au nord-est");
    expect(compassDirection(90)).toBe("à l'est");
    expect(compassDirection(180)).toBe("au sud");
    expect(compassDirection(270)).toBe("à l'ouest");
    expect(compassDirection(337.6)).toBe("au nord");
    expect(compassDirection(-45)).toBe("au nord-ouest");
  });
});

describe("referenceOffset", () => {
  it("donne distance, direction et minutes à pied", () => {
    const offset = referenceOffset(MARKET, north(300));
    expect(offset.direction).toBe("au nord");
    expect(Math.round(offset.distanceM / 10)).toBe(30);
    expect(offset.walkMin).toBe(4);
    expect(offset.atLandmark).toBe(false);
    expect(offset.tooFar).toBe(false);
  });

  it("préfère la longueur du chemin réel quand elle est plus longue", () => {
    const offset = referenceOffset(MARKET, east(200), 450);
    expect(offset.distanceM).toBe(450);
    expect(offset.walkMin).toBe(6);
  });

  it("ignore un chemin plus court que le vol d'oiseau (réponse incohérente)", () => {
    expect(Math.round(referenceOffset(MARKET, east(200), 50).distanceM / 10)).toBe(20);
  });

  it("signale le point au repère même et le point trop lointain", () => {
    expect(referenceOffset(MARKET, east(10)).atLandmark).toBe(true);
    expect(referenceOffset(MARKET, east(MAX_REFERENCE_M + 100)).tooFar).toBe(true);
  });
});

describe("textes", () => {
  it("arrondit les distances", () => {
    expect(roundedDistanceText(4)).toBe("10 m");
    expect(roundedDistanceText(44)).toBe("40 m");
    expect(roundedDistanceText(262)).toBe("250 m");
    expect(roundedDistanceText(1234)).toBe("1,2 km");
  });

  it("rédige l'indication depuis le repère", () => {
    expect(referenceText("Marché Mont-Bouët", referenceOffset(MARKET, east(250)))).toBe(
      "À 250 m à l'est de Marché Mont-Bouët · 3 min à pied",
    );
    expect(referenceText("Marché Mont-Bouët", referenceOffset(MARKET, east(5)))).toBe(
      "Au repère Marché Mont-Bouët",
    );
  });

  it("compose l'indication chauffeur sous 200 caractères", () => {
    expect(composeHint("À 250 m", " portail bleu ")).toBe("À 250 m — portail bleu");
    expect(composeHint(undefined, "portail bleu")).toBe("portail bleu");
    expect(composeHint("", "")).toBe("");
    expect(composeHint("x".repeat(150), "y".repeat(150))).toHaveLength(200);
  });
});
