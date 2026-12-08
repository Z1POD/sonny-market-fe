import { describe, expect, it } from "vitest";
import { toggleGuest } from "./guest";

describe("guest wishlist", () => {
  it("adds once and removes", () => {
    const a = toggleGuest([], "p1", true);
    expect(toggleGuest(a, "p1", true)).toHaveLength(1);
    expect(toggleGuest(a, "p1", false)).toEqual([]);
  });
});
