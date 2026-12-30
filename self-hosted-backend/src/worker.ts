import { openBackend } from "./backend.js";

export async function runWorker() {
  process.umask(0o077);
  const shutdown = new AbortController();
  const stop = () => shutdown.abort();
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  try {
    const backend = openBackend();
    try {
      const running = backend.worker.run(shutdown.signal);
      if (process.env.CP_CONTAINER === "1") console.log("✓ Publishing worker started");
      await running;
    } finally {
      backend.close();
    }
  } catch {
    console.error("Publication worker stopped. Check database access.");
    process.exitCode = 1;
  } finally {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
}
