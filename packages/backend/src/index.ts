import { createServer } from "node:http";
import { app } from "./app";
import { config } from "./config";
import { prisma } from "./db";

async function bootstrap(): Promise<void> {
  await prisma.$connect();
  if (config.AUTO_SEED) {
    const { seed } = await import("./seed");
    await seed(false);
  }
  const server = createServer(app);
  server.listen(config.PORT, "0.0.0.0", () => {
    console.log(`Electric Shop API listening on http://0.0.0.0:${config.PORT}`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received; closing server`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch(async (error) => {
  const name = error instanceof Error ? error.name : "UnknownError";
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : undefined;
  console.error("Unable to start API", { name, ...(code ? { code } : {}) });
  await prisma.$disconnect();
  process.exit(1);
});
