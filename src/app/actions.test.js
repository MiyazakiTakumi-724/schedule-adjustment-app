import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeCookies, fakeDb, fakeHeaders } from "@/test/fakes";

vi.mock("next/headers", () => ({ cookies: async () => fakeCookies, headers: async () => fakeHeaders }));
vi.mock("@/lib/prisma", async () => ({ prisma: (await import("@/test/fakes")).fakePrisma }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// redirect は、移動先の URL を持った例外を投げる（本物も例外で処理を止める）
vi.mock("next/navigation", () => ({
  redirect: (url) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  },
}));

const { createEvent, signInWithCode } = await import("./actions");
const { hashGuestCode, normalizeGuestCode } = await import("@/lib/guestCode");
const { keyedHash } = await import("@/lib/secretHash");

const form = (fields) => {
  const f = new FormData();
  Object.entries(fields).forEach(([key, value]) => f.set(key, value));
  return f;
};
const okForm = () => form({ title: "忘年会", rangeStart: "2026-12-01", rangeEnd: "2026-12-31" });
// redirect した先の URL（redirect しなければ戻り値）
const run = async (action) => {
  try {
    return { result: await action() };
  } catch (error) {
    if (error.url) return { redirectedTo: error.url };
    throw error;
  }
};
const event = (id, rangeEnd) => ({
  id,
  token: `token-${id}`,
  title: id,
  rangeStart: "2026-09-01",
  rangeEnd,
  askTimeOfDay: false,
  createdAt: new Date("2026-09-01T00:00:00Z"),
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-28T03:00:00Z"));
  fakeDb.reset();
  fakeCookies.clear();
  fakeHeaders.set("x-forwarded-for", "203.0.113.5");
});
afterEach(() => vi.useRealTimers());

describe("createEvent", () => {
  it("saves the event and opens its page", async () => {
    const { redirectedTo } = await run(() => createEvent(null, okForm()));
    const [saved] = fakeDb.tables.events;
    expect(fakeDb.tables.events).toHaveLength(1);
    expect(saved).toMatchObject({ title: "忘年会", rangeStart: "2026-12-01", rangeEnd: "2026-12-31", askTimeOfDay: false });
    expect(saved.token).toHaveLength(24);
    expect(redirectedTo).toBe(`/s/${saved.token}`);
  });

  it("marks this browser as the creator of the new event", async () => {
    await run(() => createEvent(null, okForm()));
    const [saved] = fakeDb.tables.events;
    const key = fakeCookies.get(`c_${saved.id}`)?.value;
    expect(key).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(saved.creatorKeyHash).toBe(keyedHash("creator", key));
  });

  it("returns the input error", async () => {
    const { result } = await run(() => createEvent(null, form({ title: "", rangeStart: "2026-12-01", rangeEnd: "2026-12-31" })));
    expect(result).toEqual({ error: "タイトルを入力してください" });
    expect(fakeDb.tables.events).toHaveLength(0);
  });

  it("removes expired events", async () => {
    fakeDb.reset({
      events: [event("gone", "2026-10-28"), event("kept", "2026-10-29")],
      members: [{ id: "m", eventId: "gone", name: "x", guestCodeHash: "h" }],
    });
    await run(() => createEvent(null, okForm()));
    expect(fakeDb.tables.events.map((e) => e.id)).toEqual(["kept", expect.any(String)]);
    expect(fakeDb.tables.members).toHaveLength(0);
  });

  it("stops after 10 events an hour", async () => {
    for (let i = 0; i < 10; i++) await run(() => createEvent(null, okForm()));
    const { result } = await run(() => createEvent(null, okForm()));
    expect(result).toEqual({ error: "短い時間にたくさんの日程が作られたため、しばらく作れません。1時間ほど待ってからお試しください" });
    expect(fakeDb.tables.events).toHaveLength(10);
  });
});

describe("signInWithCode", () => {
  beforeEach(() => {
    fakeDb.reset({
      events: [event("ev1", "2026-12-31")],
      members: [{ id: "m1", eventId: "ev1", name: "たくみ", guestCodeHash: hashGuestCode(normalizeGuestCode("AAAAA-22222")) }],
    });
  });

  it("opens the event of the code", async () => {
    const { redirectedTo } = await run(() => signInWithCode(null, form({ code: "aaaaa22222" })));
    expect(fakeCookies.get("m_ev1")?.value).toBe("AAAAA22222");
    expect(redirectedTo).toBe("/s/token-ev1");
  });

  it("returns the error for an unknown code", async () => {
    const { result } = await run(() => signInWithCode(null, form({ code: "BBBBB-33333" })));
    expect(result).toEqual({ error: "コードが見つかりません。入力した文字を確かめてください" });
    expect(fakeCookies.getAll()).toHaveLength(0);
  });
});
