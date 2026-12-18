import { assertLocalDatabaseUrl, withDatabaseName } from "./database-url";

describe("assertLocalDatabaseUrl", () => {
  const local = "mysql://serviceflow:CHANGE_LOCAL_ONLY@127.0.0.1:3306/serviceflow";

  it("allows the local development database", () => {
    expect(() => assertLocalDatabaseUrl(local, "local", "dev")).not.toThrow();
  });

  it("requires the isolated test database", () => {
    expect(() => assertLocalDatabaseUrl(local, "test", "test")).toThrow(/serviceflow_test/);
    expect(() =>
      assertLocalDatabaseUrl(
        "mysql://serviceflow:CHANGE_LOCAL_ONLY@127.0.0.1:3306/serviceflow_test",
        "test",
        "test",
      ),
    ).not.toThrow();
  });

  it("refuses a remote host without echoing the secret", () => {
    const url = "mysql://serviceflow:SUPERSECRET@db.example.com:3306/serviceflow";
    expect.assertions(2);
    try {
      assertLocalDatabaseUrl(url, "local", "dev");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).toMatch(/non-local/);
      expect(message).not.toContain("SUPERSECRET");
    }
  });

  it("refuses production even for a local host", () => {
    expect(() => assertLocalDatabaseUrl(local, "production", "deploy")).toThrow(/production/);
  });

  it("refuses an unexpected database name", () => {
    expect(() =>
      assertLocalDatabaseUrl(
        "mysql://serviceflow:CHANGE_LOCAL_ONLY@127.0.0.1:3306/customers",
        "local",
        "dev",
      ),
    ).toThrow(/unexpected database/);
  });
});

describe("withDatabaseName", () => {
  it("replaces only the database name", () => {
    expect(
      withDatabaseName(
        "mysql://serviceflow:CHANGE_LOCAL_ONLY@127.0.0.1:3306/serviceflow",
        "serviceflow_test",
      ),
    ).toBe("mysql://serviceflow:CHANGE_LOCAL_ONLY@127.0.0.1:3306/serviceflow_test");
  });
});
