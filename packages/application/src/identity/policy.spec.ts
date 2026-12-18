import { assertOwnerChange } from "./policy";

describe("last owner rule", () => {
  it("rejects demoting the only active owner", () => {
    expect(() =>
      assertOwnerChange({
        activeOwnerCount: 1,
        currentRole: "OWNER",
        nextRole: "MANAGER",
        nextStatus: "ACTIVE",
      }),
    ).toThrow(/last owner/i);
  });

  it("allows demotion when another active owner remains", () => {
    expect(() =>
      assertOwnerChange({
        activeOwnerCount: 2,
        currentRole: "OWNER",
        nextRole: "MANAGER",
        nextStatus: "ACTIVE",
      }),
    ).not.toThrow();
  });
});
