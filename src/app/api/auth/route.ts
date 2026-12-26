import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  clearFailedAttempts,
  createSessionToken,
  getAuthConfig,
  isAuthenticated,
  recordFailedAttempt,
  revokeSessionToken,
  SESSION_COOKIE_NAME,
  verifyCsrf,
  verifyPin,
} from "@/lib/auth";

function getClientKey(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function GET(req: NextRequest) {
  const configured = Boolean(getAuthConfig());
  return NextResponse.json({
    configured,
    authenticated: configured && isAuthenticated(req),
  });
}

export async function POST(req: NextRequest) {
  const cfg = getAuthConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: "Authentication is not configured on the server" },
      { status: 503 }
    );
  }

  if (!verifyCsrf(req)) {
    return NextResponse.json({ error: "CSRF validation failed" }, { status: 403 });
  }

  const clientKey = getClientKey(req);
  const rate = checkRateLimit(clientKey);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many failed attempts. Try again in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const pin = typeof body?.pin === "string" ? body.pin : "";

  if (!verifyPin(pin)) {
    recordFailedAttempt(clientKey);
    return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
  }

  clearFailedAttempts(clientKey);
  const token = createSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Failed to create session" }, { status: 500 });
  }

  const isHttps =
    req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isHttps || process.env.NODE_ENV === "production",
    maxAge: cfg.ttlSeconds,
  });
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!verifyCsrf(req)) {
    return NextResponse.json({ error: "CSRF validation failed" }, { status: 403 });
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  revokeSessionToken(token);

  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
