import { describe, expect, it } from "vitest";
import { clampToZone, safeMargin } from "./zone-bounds";
import type { PrintZone } from "../types";

const zone: PrintZone = { id: "z", label: "Back", kind: "decal", position: [0, 0, 0], rotation: [0, 0, 0], size: [0.4, 0.5], printAreaCm: [20, 25], cameraPosition: [0, 0, 1], allowedMethods: [] };
const t = { x: 0, y: 0, scale: 0.5, rotation: 0, opacity: 1 };

describe("clampToZone", () => {
  it("derives a 3 mm margin from the zone's own cm→unit ratio", () => {
    expect(safeMargin(zone)[0]).toBeCloseTo(0.006); // 0.3 cm × (0.4 / 20)
  });
  it("shrinks oversize artwork to fit inside the safe area", () => {
    const r = clampToZone(zone, { ...t, scale: 2 }, 1);
    expect(r.scale * 0.5).toBeLessThanOrEqual(0.4 - 0.012 + 1e-6); // square artwork limited by the narrower width
    expect(r.scale).toBeLessThan(1);
  });
  it("pulls the centre back inside the margin", () => {
    const r = clampToZone(zone, { ...t, scale: 0.4, x: 1, y: -1 }, 1);
    const halfW = (0.4 * 0.5) / 2; // artwork half-width in units
    expect(Math.abs(r.x) * 0.2 + halfW).toBeLessThanOrEqual(0.2 - 0.006 + 1e-6);
    expect(Math.abs(r.y) * 0.25 + halfW).toBeLessThanOrEqual(0.25 - 0.006 + 1e-6);
  });
  it("leaves wrap zones alone", () => {
    expect(clampToZone({ ...zone, kind: "wrap" }, { ...t, scale: 2, x: 1 })).toEqual({ ...t, scale: 2, x: 1 });
  });
});
