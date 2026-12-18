import { describe, expect, it } from "vitest";

import { isLocale } from "./locales";

describe("isLocale", () => {
  it("accepts the product locales", () => {
    expect(isLocale("tr")).toBe(true);
    expect(isLocale("en")).toBe(true);
  });

  it("rejects other locale codes", () => {
    expect(isLocale("de")).toBe(false);
  });
});
