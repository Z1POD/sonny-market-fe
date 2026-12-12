import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { triplanarUv } from "./triplanar";

const c = new THREE.Vector3(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
describe("triplanarUv", () => {
  it("maps front-facing points by x/y and mirrors u for the back so artwork reads correctly from behind", () => {
    expect(triplanarUv(V(0.25, 0.1, 0.4), V(0, 0, 1), c, 1).x).toBeCloseTo(0.75);
    expect(triplanarUv(V(0.25, 0.1, -0.4), V(0, 0, -1), c, 1).x).toBeCloseTo(0.25);
    expect(triplanarUv(V(0, 0.25, 0.4), V(0, 0, 1), c, 1).y).toBeCloseTo(0.25); // canvas y points down
  });
  it("uses z for side faces and keeps values inside the canvas for in-bounds points", () => {
    const uv = triplanarUv(V(0.4, 0, 0.3), V(1, 0, 0), c, 1);
    expect(uv.x).toBeCloseTo(0.2);
    expect(uv.x).toBeGreaterThanOrEqual(0);
    expect(uv.x).toBeLessThanOrEqual(1);
  });
});
