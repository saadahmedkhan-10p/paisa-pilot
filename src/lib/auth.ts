import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "kye_session";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes

interface RateLimitEntry {
  count: number;
  lockedUntil: number | null;
}

const failedAttempts = new Map<string, RateLimitEntry>();
const revokedJtis = new Map<string, number>(); // jti -> expiresAtMs

export function getAuthConfig(): { pin: string; secret: string; ttlSeconds: number } | null {
  const pin = process.env.APP_ACCESS_PIN?.trim();
  const secret = process.env.APP_SESSION_SECRET?.trim();
  if (!pin || !secret) {
    return null;
  }
  const rawTtl = Number(process.env.APP_SESSION_TTL_SECONDS);
  const ttlSeconds = Number.isFinite(rawTtl) && rawTtl > 0 ? rawTtl : 86400; // 24h default
  return { pin, secret, ttlSeconds };
}

export function verifyPin(inputPin: string): boolean {
  const cfg = getAuthConfig();
  if (!cfg || !inputPin) return false;
  const a = Buffer.from(inputPin, "utf8");
  const b = Buffer.from(cfg.pin, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(nowMs = Date.now()): string | null {
  const cfg = getAuthConfig();
  if (!cfg) return null;

  const exp = nowMs + cfg.ttlSeconds * 1000;
  const jti = crypto.randomUUID();
  const payload = `${nowMs}:${exp}:${jti}`;
  const sig = crypto.createHmac("sha256", cfg.secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined, nowMs = Date.now()): boolean {
  const cfg = getAuthConfig();
  if (!cfg || !token) return false;

  const lastDot = token.lastIndexOf(".");
  if (lastDot === -1) return false;

  const payload = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);
  const parts = payload.split(":");
  if (parts.length !== 3) return false;

  const exp = Number(parts[1]);
  const jti = parts[2];
  if (!Number.isFinite(exp) || nowMs >= exp || !jti) return false;

  if (revokedJtis.has(jti)) return false;

  const expectedSig = crypto.createHmac("sha256", cfg.secret).update(payload).digest("hex");
  const sigBuf = Buffer.from(sig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (sigBuf.length !== expectedBuf.length || sigBuf.length === 0) return false;

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export function revokeSessionToken(token: string | undefined): void {
  if (!token) return;
  const lastDot = token.lastIndexOf(".");
  if (lastDot === -1) return;
  const parts = token.slice(0, lastDot).split(":");
  if (parts.length !== 3) return;
  const exp = Number(parts[1]);
  const jti = parts[2];
  if (jti && Number.isFinite(exp)) {
    revokedJtis.set(jti, exp);
  }
  // Prune expired revocations
  const now = Date.now();
  for (const [key, expiresAt] of revokedJtis.entries()) {
    if (now >= expiresAt) revokedJtis.delete(key);
  }
}

export function checkRateLimit(clientKey: string, nowMs = Date.now()): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const entry = failedAttempts.get(clientKey);
  if (!entry) return { allowed: true };

  if (entry.lockedUntil && nowMs < entry.lockedUntil) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - nowMs) / 1000),
    };
  }

  if (entry.lockedUntil && nowMs >= entry.lockedUntil) {
    failedAttempts.delete(clientKey);
  }

  return { allowed: true };
}

export function recordFailedAttempt(clientKey: string, nowMs = Date.now()): void {
  const entry = failedAttempts.get(clientKey) || { count: 0, lockedUntil: null };
  entry.count += 1;
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    entry.lockedUntil = nowMs + LOCKOUT_MS;
  }
  failedAttempts.set(clientKey, entry);
}

export function clearFailedAttempts(clientKey: string): void {
  failedAttempts.delete(clientKey);
}

export function isAuthenticated(req: NextRequest): boolean {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function verifyCsrf(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }
  const host = req.headers.get("host");
  const origin = req.headers.get("origin");
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  const referer = req.headers.get("referer");
  if (referer && host) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }
  return true;
}

export function requireAuth(req: NextRequest): NextResponse | null {
  if (!getAuthConfig()) {
    return NextResponse.json(
      { error: "Authentication is not configured on the server" },
      { status: 503 }
    );
  }
  if (!verifyCsrf(req)) {
    return NextResponse.json({ error: "CSRF validation failed" }, { status: 403 });
  }
  if (!isAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export function resetAuthStateForTests(): void {
  failedAttempts.clear();
  revokedJtis.clear();
}
