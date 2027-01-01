import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { verifyCsrf } from "@/lib/auth";

const WAITLIST_KEY = "paisapilot:waitlist";
const LOCAL_WAITLIST_FILE = path.join(process.cwd(), "data", "waitlist.json");

interface WaitlistEntry {
  email: string;
  createdAt: string;
  source: string;
}

function getRedisConfig(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ""
  ).trim();
  if (!url || !token) return null;
  return { url, token };
}

async function readWaitlist(): Promise<WaitlistEntry[]> {
  const redis = getRedisConfig();
  if (redis) {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(WAITLIST_KEY)}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { result?: string | null };
    if (!data.result) return [];
    try {
      const parsed = JSON.parse(data.result);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  try {
    const raw = await fs.readFile(LOCAL_WAITLIST_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeWaitlist(entries: WaitlistEntry[]): Promise<void> {
  const redis = getRedisConfig();
  if (redis) {
    const res = await fetch(`${redis.url}/set/${encodeURIComponent(WAITLIST_KEY)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redis.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(JSON.stringify(entries)),
    });
    if (!res.ok) {
      throw new Error(`Redis waitlist write failed (${res.status})`);
    }
    return;
  }

  await fs.mkdir(path.dirname(LOCAL_WAITLIST_FILE), { recursive: true });
  await fs.writeFile(LOCAL_WAITLIST_FILE, JSON.stringify(entries, null, 2), "utf8");
}

export async function POST(req: NextRequest) {
  if (!verifyCsrf(req)) {
    return NextResponse.json({ error: "CSRF validation failed" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const rawEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  try {
    const entries = await readWaitlist();
    if (entries.some((e) => e.email === rawEmail)) {
      return NextResponse.json({ ok: true, alreadyJoined: true });
    }
    entries.push({
      email: rawEmail,
      createdAt: new Date().toISOString(),
      source: typeof body?.source === "string" ? body.source : "landing",
    });
    await writeWaitlist(entries);
    return NextResponse.json({ ok: true, alreadyJoined: false });
  } catch {
    return NextResponse.json({ error: "Could not save waitlist signup." }, { status: 500 });
  }
}
