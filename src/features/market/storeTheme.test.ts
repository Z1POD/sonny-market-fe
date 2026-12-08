import { describe, expect, it } from "vitest";
import { storeTheme } from "./contract";

describe("storeTheme", () => {
  it("reads banner, background and accent", () => {
    expect(storeTheme({ name: "x", theme: { banner_image: "https://a/b.png", accent_color: "#0a7" } })).toEqual({ banner_url: "https://a/b.png", background: undefined, accent: "#0a7", text: undefined });
  });
  it("ignores empty or missing themes", () => {
    expect(storeTheme({ name: "x" })).toBeUndefined();
    expect(storeTheme({ name: "x", theme: {} })).toBeUndefined();
  });
});
