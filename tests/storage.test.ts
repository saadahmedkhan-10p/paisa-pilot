import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultStore, readStore, writeStore } from "@/lib/storage";

describe("storage (cloud Redis REST mode)", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  });

  afterEach(() => {
    process.env = { ...origEnv };
    vi.restoreAllMocks();
  });

  it("returns default store when Redis key is empty", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ result: null }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const store = await readStore();
    expect(store.version).toBe(2);
    expect(store.transactions).toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.upstash.io/get/paisapilot%3Astore",
      expect.objectContaining({
        headers: { Authorization: "Bearer test-token" },
      })
    );
  });

  it("writes and reads StoreData via Upstash REST", async () => {
    const sample = createDefaultStore();
    sample.userAccounts = ["acc-1"];

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ result: "OK" }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ result: JSON.stringify(sample) }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await writeStore(sample);
    const loaded = await readStore();

    expect(loaded.userAccounts).toEqual(["acc-1"]);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://example.upstash.io/set/paisapilot%3Astore",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer test-token",
          "Content-Type": "application/json",
        },
      })
    );
  });
});
