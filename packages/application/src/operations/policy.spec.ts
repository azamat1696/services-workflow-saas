import { assertRequestTransition, customerVisibility, formatWorkOrderNumber } from "./policy";

describe("operations policy", () => {
  it("formats the tenant display number", () => {
    expect(formatWorkOrderNumber(1)).toBe("SF-000001");
    expect(formatWorkOrderNumber(42)).toBe("SF-000042");
  });

  it("hides customer detail from a technician and keeps finance minimal", () => {
    expect(customerVisibility("TECHNICIAN")).toBe("hidden");
    expect(customerVisibility("FINANCE")).toBe("minimal");
    expect(customerVisibility("DISPATCHER")).toBe("full");
  });

  it("rejects a request jump to converted outside convert", () => {
    expect(() => assertRequestTransition("READY", "CONVERTED")).toThrow(
      expect.objectContaining({ code: "REQUEST_INVALID_TRANSITION" }),
    );
    expect(() => assertRequestTransition("NEW", "READY")).not.toThrow();
  });
});
