import { describe, expect, it } from "vitest";
import { modelCacheKey, planEviction } from "./model-cache";

describe("modelCacheKey", () => {
  it("ignores signed-url parameters but keeps real ones", () => {
    expect(modelCacheKey("https://cdn.x/m/tee.glb?X-Amz-Signature=abc&Expires=1&v=3")).toBe("https://cdn.x/m/tee.glb?v=3");
    expect(modelCacheKey("https://cdn.x/m/tee.glb?token=zzz")).toBe("https://cdn.x/m/tee.glb");
  });
  it("is stable for the same file", () => {
    expect(modelCacheKey("https://cdn.x/m/tee.glb")).toBe(modelCacheKey("https://cdn.x/m/tee.glb#frag"));
  });
});

describe("planEviction", () => {
  it("drops the least recently used files until the total fits, never the one just stored", () => {
    const idx = { a: { size: 60, ts: 1 }, b: { size: 60, ts: 2 }, c: { size: 60, ts: 3 } };
    expect(planEviction(idx, "c", 100)).toEqual(["a", "b"]);
    expect(planEviction(idx, "a", 100)).toEqual(["b", "c"]);
    expect(planEviction(idx, "c", 1000)).toEqual([]);
  });
});
