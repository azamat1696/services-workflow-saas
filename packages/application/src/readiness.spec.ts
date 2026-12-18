import { summarizeReadiness } from "./readiness";

describe("summarizeReadiness", () => {
  it("is ok only when mysql, redis, and object storage are up", () => {
    expect(
      summarizeReadiness({ mysql: "up", redis: "up", objectStorage: "up" }),
    ).toEqual({
      status: "ok",
      checks: { mysql: "up", redis: "up", objectStorage: "up" },
    });
  });

  it("is unavailable when any dependency is down", () => {
    expect(
      summarizeReadiness({ mysql: "up", redis: "down", objectStorage: "up" }).status,
    ).toBe("unavailable");
  });
});
