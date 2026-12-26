import "dotenv/config";
import { prisma } from "../db.js";
import { buildReadingSeed } from "./readingSeed.js";
import { buildListeningSeed } from "./listeningSeed.js";
import { buildWritingSpeakingSeed } from "./writingSpeakingSeed.js";

export async function ensureSeedBank(): Promise<{ inserted: number; total: number }> {
  const existingCount = await prisma.questionItem.count();
  const seeds = [
    ...buildReadingSeed(),
    ...buildListeningSeed(),
    ...buildWritingSpeakingSeed(),
  ];

  let inserted = 0;
  for (const item of seeds) {
    const exists = await prisma.questionItem.findUnique({
      where: { contentHash: item.contentHash },
      select: { id: true },
    });
    if (!exists) {
      await prisma.questionItem.create({
        data: {
          taskType: item.taskType,
          topic: item.topic,
          difficulty: item.difficulty,
          modulePath: item.modulePath,
          groupId: item.groupId ?? item.contentHash,
          groupIndex: item.groupIndex ?? 0,
          payload: item.payload as never,
          answerKey: item.answerKey as never,
          explanation: item.explanation,
          source: "seed",
          contentHash: item.contentHash,
          active: true,
        },
      });
      inserted++;
    }
  }

  const total = existingCount + inserted;
  return { inserted, total };
}

// Allow running directly: npx tsx src/seed/seed.ts
if (process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js")) {
  ensureSeedBank()
    .then((res) => {
      console.log(`Seed complete: inserted ${res.inserted}, total items ${res.total}`);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
