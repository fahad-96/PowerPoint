import { seed } from "../src/seed";
import { prisma } from "../src/db";

// Manual seeding intentionally refreshes the demo tenant. Startup AUTO_SEED calls
// seed(false) instead and never clears an existing database.
seed(true)
  .catch((error) => {
    const name = error instanceof Error ? error.name : "UnknownError";
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : undefined;
    console.error("Seed failed", { name, ...(code ? { code } : {}) });
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
