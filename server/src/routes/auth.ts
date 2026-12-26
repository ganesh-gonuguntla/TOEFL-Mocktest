import { Router } from "express";
import bcrypt from "bcryptjs";
import { loginSchema, registerSchema } from "@mockband/shared";
import { prisma } from "../db.js";
import {
  attachUser,
  clearSessionCookie,
  createSession,
  SESSION_COOKIE,
  setSessionCookie,
  type AuthedRequest,
} from "../auth.js";

export const authRouter = Router();

authRouter.use(attachUser);

authRouter.post("/register", async (req: AuthedRequest, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", code: "VALIDATION" });
    return;
  }
  const { email, password, name } = parsed.data;
  const normalized = email.toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalized } });
  if (existing) {
    res.status(409).json({ error: "Email already registered", code: "EMAIL_TAKEN" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { email: normalized, passwordHash, name },
    select: { id: true, email: true, name: true },
  });
  const token = await createSession(user.id);
  setSessionCookie(res, token);
  res.status(201).json({ user });
});

authRouter.post("/login", async (req: AuthedRequest, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", code: "VALIDATION" });
    return;
  }
  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email: true, name: true, passwordHash: true },
  });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok || !user) {
    res.status(401).json({ error: "Invalid email or password", code: "BAD_CREDENTIALS" });
    return;
  }
  const token = await createSession(user.id);
  setSessionCookie(res, token);
  const { passwordHash: _h, ...dto } = user;
  res.json({ user: dto });
});

authRouter.post("/logout", async (req: AuthedRequest, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", async (req: AuthedRequest, res) => {
  if (!req.userId) {
    res.json({ user: null });
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { id: true, email: true, name: true },
  });
  res.json({ user: user ?? null });
});
