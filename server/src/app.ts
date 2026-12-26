import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { authRouter } from "./routes/auth.js";
import { attemptRouter } from "./routes/attempts.js";
import { bankRouter } from "./routes/bank.js";
import { audioRouter } from "./routes/audio.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",").map((s) => s.trim()),
      credentials: true,
    }),
  );
  // 8mb allows short base64 speaking audio uploads on /api/audio/transcribe while keeping JSON routes tight
  app.use("/api/audio", express.json({ limit: "9mb" }));
  app.use(express.json({ limit: "256kb" }));
  app.use(cookieParser());

  const limiter = rateLimit({
    windowMs: 60_000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  const authLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use("/api/", limiter);
  app.use("/api/auth/", authLimiter);

  app.get("/api/health", (_req, res) =>
    res.json({
      ok: true,
      serverNowMs: Date.now(),
    }),
  );
  app.use("/api/auth", authRouter);
  app.use("/api/attempts", attemptRouter);
  app.use("/api/bank", bankRouter);
  app.use("/api/audio", audioRouter);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error", code: "INTERNAL" });
  });

  return app;
}
