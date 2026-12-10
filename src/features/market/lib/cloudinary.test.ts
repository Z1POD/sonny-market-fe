import { describe, expect, it } from "vitest";
import { sizedImage } from "./cloudinary";

describe("sizedImage", () => {
  it("adds a transformation to Cloudinary urls only", () => {
    expect(sizedImage("https://res.cloudinary.com/x/image/upload/v1/a.png", 96)).toBe("https://res.cloudinary.com/x/image/upload/w_96,h_96,c_fill,q_auto,f_auto/v1/a.png");
    expect(sizedImage("https://cdn.example.com/a.png", 96)).toBe("https://cdn.example.com/a.png");
    expect(sizedImage(null, 96)).toBe("");
  });
});
