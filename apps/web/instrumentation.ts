export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "edge") {
    return;
  }
  const { loadWebEnv } = await import("@serviceflow/config");
  loadWebEnv(process.env);
}
