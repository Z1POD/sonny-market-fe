import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ensurePatternUv } from "./pattern-uv";

describe("ensurePatternUv", () => {
  it("adds per-vertex uv1 in 0..1 without touching the source geometry", () => {
    const source = new THREE.BoxGeometry(2, 3, 1);
    const mesh = new THREE.Mesh(source);
    ensurePatternUv(mesh);
    expect(mesh.geometry).not.toBe(source);
    expect(source.attributes["uv1"]).toBeUndefined();
    const uv = mesh.geometry.attributes["uv1"]!;
    expect(uv.count).toBe(mesh.geometry.attributes["position"]!.count);
    for (let i = 0; i < uv.count; i++) {
      expect(uv.getX(i)).toBeGreaterThanOrEqual(-1e-6);
      expect(uv.getX(i)).toBeLessThanOrEqual(1 + 1e-6);
    }
  });
});
