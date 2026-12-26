import type { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";
import { prisma } from "./db.js";

export const SESSION_COOKIE = "mb_session";
export const GUEST_COOKIE = "mb_guest";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const GUEST_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface AuthedRequest extends Request {
  userId?: string;
  guestId?: string;
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomUUID() + crypto.randomUUID();
  await prisma.session.create({
    data: {
      token,
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });
  return token;
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS,
    path: "/",
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export function ensureGuestId(req: AuthedRequest, res: Response): string {
  if (req.guestId) return req.guestId;
  const existing = req.cookies?.[GUEST_COOKIE];
  if (typeof existing === "string" && existing.length >= 16) {
    req.guestId = existing;
    return existing;
  }
  const guestId = `g_${crypto.randomUUID().replace(/-/g, "")}`;
  res.cookie(GUEST_COOKIE, guestId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: GUEST_TTL_MS,
    path: "/",
  });
  req.guestId = guestId;
  return guestId;
}

/** Attaches req.userId (if logged in) and req.guestId (if guest cookie exists). */
export async function attachUser(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
) {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) {
      const session = await prisma.session.findUnique({
        where: { token },
        include: { user: true },
      });
      if (session && session.expiresAt > new Date()) {
        req.userId = session.userId;
      }
    }
    const guest = req.cookies?.[GUEST_COOKIE];
    if (typeof guest === "string" && guest.length >= 16) {
      req.guestId = guest;
    }
    next();
  } catch (err) {
    next(err);
  }
}

/** Requires a logged-in user; guests get 401. */
export function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.userId) {
    res.status(401).json({ error: "Authentication required", code: "UNAUTHENTICATED" });
    return;
  }
  next();
}

/** Verify the caller owns an attempt (by userId or matching guestId). */
export function ownsAttempt(
  req: AuthedRequest,
  attempt: { userId: string | null; guestId: string | null },
): boolean {
  if (req.userId && attempt.userId === req.userId) return true;
  if (req.guestId && attempt.guestId && attempt.guestId === req.guestId) return true;
  // Backward compatibility if an older attempt has neither userId nor guestId
  if (!attempt.userId && !attempt.guestId) return true;
  return false;
}
