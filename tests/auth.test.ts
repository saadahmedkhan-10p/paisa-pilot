import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  checkRateLimit,
  createSessionToken,
  getAuthConfig,
  recordFailedAttempt,
  requireAuth,
  resetAuthStateForTests,
  revokeSessionToken,
  SESSION_COOKIE_NAME,
  verifyPin,
  verifySessionToken,
} from "@/lib/auth";

describe("Authentication & Security Hardening", () => {
  const origPin = process.env.APP_ACCESS_PIN;
  const origSecret = process.env.APP_SESSION_SECRET;
  const origTtl = process.env.APP_SESSION_TTL_SECONDS;

  beforeEach(() => {
    resetAuthStateForTests();
    process.env.APP_ACCESS_PIN = "987654";
    process.env.APP_SESSION_SECRET = "super-strong-random-session-secret-key-12345";
    process.env.APP_SESSION_TTL_SECONDS = "3600";
  });

  afterEach(() => {
    process.env.APP_ACCESS_PIN = origPin;
    process.env.APP_SESSION_SECRET = origSecret;
    process.env.APP_SESSION_TTL_SECONDS = origTtl;
  });

  it("fails securely when APP_ACCESS_PIN or APP_SESSION_SECRET is missing", () => {
    delete process.env.APP_ACCESS_PIN;
    expect(getAuthConfig()).toBeNull();
    expect(verifyPin("1234")).toBe(false);

    const req = new NextRequest("http://localhost:3000/api/expenses");
    const res = requireAuth(req);
    expect(res?.status).toBe(503);
  });

  it("rejects invalid PIN and accepts valid PIN", () => {
    expect(verifyPin("1234")).toBe(false);
    expect(verifyPin("987654")).toBe(true);
  });

  it("creates and verifies valid session tokens and rejects expired ones", () => {
    const now = 1_700_000_000_000;
    const token = createSessionToken(now);
    expect(token).not.toBeNull();
    expect(verifySessionToken(token!, now + 1000)).toBe(true);
    expect(verifySessionToken(token!, now + 3600 * 1000 + 1)).toBe(false);
  });

  it("rejects tampered signatures", () => {
    const token = createSessionToken()!;
    const tampered = token.slice(0, -4) + "abcd";
    expect(verifySessionToken(tampered)).toBe(false);
  });

  it("invalidates session tokens on logout", () => {
    const token = createSessionToken()!;
    expect(verifySessionToken(token)).toBe(true);
    revokeSessionToken(token);
    expect(verifySessionToken(token)).toBe(false);
  });

  it("enforces brute-force rate limiting and temporary lockout", () => {
    const key = "192.168.1.50";
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit(key).allowed).toBe(true);
      recordFailedAttempt(key);
    }
    const blocked = checkRateLimit(key);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("blocks unauthenticated API requests and cross-origin CSRF POSTs", () => {
    const unauthReq = new NextRequest("http://localhost:3000/api/expenses");
    expect(requireAuth(unauthReq)?.status).toBe(401);

    const token = createSessionToken()!;
    const csrfReq = new NextRequest("http://localhost:3000/api/sync", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example.com",
        cookie: `${SESSION_COOKIE_NAME}=${token}`,
      },
    });
    expect(requireAuth(csrfReq)?.status).toBe(403);
  });
});
