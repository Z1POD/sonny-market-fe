import { describe, expect, it } from "vitest";
import { canRender3D } from "./device-capability";

const ok = { hasWebGL: true, softwareRenderer: false };
describe("canRender3D", () => {
  it("accepts a normal device and unknown memory", () => {
    expect(canRender3D(ok)).toBe(true);
    expect(canRender3D({ ...ok, memoryGb: 4, cores: 8 })).toBe(true);
  });
  it("rejects weak or constrained devices", () => {
    expect(canRender3D({ ...ok, hasWebGL: false })).toBe(false);
    expect(canRender3D({ ...ok, softwareRenderer: true })).toBe(false);
    expect(canRender3D({ ...ok, memoryGb: 1 })).toBe(false);
    expect(canRender3D({ ...ok, cores: 2 })).toBe(false);
    expect(canRender3D({ ...ok, saveData: true })).toBe(false);
    expect(canRender3D({ ...ok, slowNetwork: true })).toBe(false);
  });
});
