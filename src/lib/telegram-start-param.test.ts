import { describe, expect, it } from "vitest";
import { parseStartParam, productStartParam } from "./telegram-start-param";

describe("product deep links", () => {
  it("round-trips a slug through start_param", () => {
    const p = productStartParam("blue-tee-2");
    expect(p).toBe("p_blue-tee-2");
    expect(parseStartParam(p)).toEqual({ type: "product", id: "blue-tee-2" });
  });
  it("refuses slugs Telegram would not accept", () => {
    expect(productStartParam("a b")).toBeNull();
    expect(productStartParam("é")).toBeNull();
  });
});
