import { describe, expect, it } from "vitest";
import {
  addFix,
  emptyTrace,
  formatLength,
  type GpsFix,
  isTraceSendable,
  medianAccuracyM,
  traceToEwkt,
} from "./trace";

// ~11 m par 0,0001° de latitude près de l'équateur (Libreville).
const fix = (lat: number, accuracyM = 5, lon = 9.45): GpsFix => ({ lon, lat, accuracyM, at: 0 });

describe("addFix", () => {
  it("garde le premier relevé précis sans longueur", () => {
    const t = addFix(emptyTrace(), fix(0.4));
    expect(t.points).toHaveLength(1);
    expect(t.lengthM).toBe(0);
  });

  it("écarte un relevé imprécis ou sans précision et le compte", () => {
    let t = addFix(emptyTrace(), fix(0.4, 80));
    t = addFix(t, fix(0.4, Number.NaN));
    expect(t.points).toHaveLength(0);
    expect(t.rejected).toBe(2);
  });

  it("ignore un relevé trop proche (arrêt) sans le compter comme rejet", () => {
    const t = addFix(addFix(emptyTrace(), fix(0.4)), fix(0.40001));
    expect(t.points).toHaveLength(1);
    expect(t.rejected).toBe(0);
  });

  it("écarte un saut aberrant", () => {
    const t = addFix(addFix(emptyTrace(), fix(0.4)), fix(0.41));
    expect(t.points).toHaveLength(1);
    expect(t.rejected).toBe(1);
  });

  it("cumule la longueur des pas gardés", () => {
    let t = emptyTrace();
    for (const lat of [0.4, 0.4002, 0.4004]) t = addFix(t, fix(lat));
    expect(t.points).toHaveLength(3);
    expect(t.lengthM).toBeGreaterThan(43);
    expect(t.lengthM).toBeLessThan(46);
  });
});

describe("envoi", () => {
  it("exige deux points et 20 m", () => {
    expect(isTraceSendable(emptyTrace())).toBe(false);
    const short = addFix(addFix(emptyTrace(), fix(0.4)), fix(0.40009));
    expect(isTraceSendable(short)).toBe(false);
    const ok = addFix(addFix(emptyTrace(), fix(0.4)), fix(0.4002));
    expect(isTraceSendable(ok)).toBe(true);
  });

  it("produit un LineString EWKT arrondi au mètre", () => {
    const t = addFix(addFix(emptyTrace(), fix(0.4, 5, 9.4512345)), fix(0.4002, 5, 9.4512345));
    expect(traceToEwkt(t)).toBe("SRID=4326;LINESTRING(9.45123 0.4,9.45123 0.4002)");
  });
});

describe("affichage", () => {
  it("donne la précision médiane", () => {
    expect(medianAccuracyM(emptyTrace())).toBeNull();
    let t = emptyTrace();
    for (const [lat, acc] of [
      [0.4, 4],
      [0.4002, 12],
      [0.4004, 6],
    ] as const)
      t = addFix(t, fix(lat, acc));
    expect(medianAccuracyM(t)).toBe(6);
  });

  it("formate la longueur en m puis en km", () => {
    expect(formatLength(849.6)).toBe("850 m");
    expect(formatLength(2412)).toBe("2,4 km");
  });
});
