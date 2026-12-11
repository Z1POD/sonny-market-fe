import { describe, expect, it } from "vitest";
import { orderStartParam, parseStartParam, productStartParam } from "./telegram-start-param";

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

describe("order deep links", () => {
  it("round-trips an order uuid through start_param", () => {
    const id = "3f2a9c1e-7b44-4d0a-9a51-0c6f1e2d8b77";
    const p = orderStartParam(id);
    expect(p).toBe(`o_${id}`);
    expect(parseStartParam(p)).toEqual({ type: "order", id });
  });
  it("ignores an empty id and unsafe characters", () => {
    expect(parseStartParam("o_")).toBeNull();
    expect(orderStartParam("a b")).toBeNull();
  });
});
