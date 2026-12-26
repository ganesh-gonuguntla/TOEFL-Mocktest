import "dotenv/config";
import { createApp } from "./app.js";
import { prisma } from "./db.js";
import { ensureSeedBank } from "./seed/seed.js";
import { scoreAttempt } from "./scoring/scorer.js";
import { defaultLlmRouter } from "./llm/providers.js";

const port = Number(process.env.PORT ?? 3001);
const app = createApp();

// Retry pending section scoring automatically every 60 seconds when an LLM provider is configured.
function startScoringRetryWorker() {
  const interval = setInterval(async () => {
    if (!defaultLlmRouter.hasConfiguredProvider()) return;
    try {
      const pending = await prisma.sectionScore.findMany({
        where: {
          status: "pending",
          nextRetryAt: { lte: new Date() },
          retryCount: { lt: 5 },
        },
        select: { attemptId: true },
        distinct: ["attemptId"],
        take: 3,
      });
      for (const p of pending) {
        await scoreAttempt(p.attemptId).catch(() => {});
      }
    } catch {
      // Ignore background retry tick errors
    }
  }, 60_000);
  interval.unref();
}

async function boot() {
  try {
    const seeded = await ensureSeedBank();
    if (seeded.inserted > 0) {
      console.log(`Seeded ${seeded.inserted} question items (total: ${seeded.total}).`);
    }
  } catch (err) {
    console.error("Warning: auto-seed failed:", err);
  }

  startScoringRetryWorker();

  app.listen(port, () => {
    console.log(`MockBand server listening on http://localhost:${port}`);
  });
}

void boot();

process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});
