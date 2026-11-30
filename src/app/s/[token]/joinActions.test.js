import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeCookies, fakeDb, fakeHeaders } from "@/test/fakes";

vi.mock("next/headers", () => ({ cookies: async () => fakeCookies, headers: async () => fakeHeaders }));
vi.mock("@/lib/prisma", async () => ({ prisma: (await import("@/test/fakes")).fakePrisma }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  },
}));

const { joinEvent } = await import("./actions");
const { EVENT_NOT_FOUND } = await import("@/lib/events");
const { findMemberByCode } = await import("@/lib/memberSession");
const { keyedHash } = await import("@/lib/secretHash");

const form = (nickname) => {
  const f = new FormData();
  f.set("nickname", nickname);
  return f;
};
const run = async (action) => {
  try {
    return { result: await action() };
  } catch (error) {
    if (error.url) return { redirectedTo: error.url };
    throw error;
  }
};
const event = (id, rangeEnd = "2026-12-31") => ({
  id,
  token: `token-${id}`,
  title: id,
  rangeStart: "2026-12-01",
  rangeEnd,
  askTimeOfDay: false,
  createdAt: new Date("2026-11-01T00:00:00Z"),
});
const members = (count, eventId) =>
  Array.from({ length: count }, (_, i) => ({ id: `m${i}`, eventId, name: `人${i}`, guestCodeHash: `h${i}` }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-28T03:00:00Z"));
  fakeDb.reset({ events: [event("ev1"), event("old", "2026-10-01")] });
  fakeCookies.clear();
  fakeHeaders.set("x-forwarded-for", "203.0.113.5");
});
afterEach(() => vi.useRealTimers());

describe("joinEvent", () => {
  it("creates a member with a code cookie", async () => {
    const { redirectedTo } = await run(() => joinEvent("token-ev1", null, form(" たくみ ")));
    const [member] = fakeDb.tables.members;
    expect(member).toMatchObject({ eventId: "ev1", name: "たくみ", submitted: false });
    const cookie = fakeCookies.get("m_ev1")?.value;
    expect(cookie).toMatch(/^[2-9A-HJKMNP-Z]{10}$/);
    expect((await findMemberByCode(cookie))?.id).toBe(member.id);
    expect(redirectedTo).toBe("/s/token-ev1?joined=1");
  });

  it("does not make a second member for a browser that already joined", async () => {
    await run(() => joinEvent("token-ev1", null, form("たくみ")));
    const cookie = fakeCookies.get("m_ev1")?.value;
    const { redirectedTo } = await run(() => joinEvent("token-ev1", null, form("たくみ")));
    expect(fakeDb.tables.members).toHaveLength(1);
    expect(fakeCookies.get("m_ev1")?.value).toBe(cookie);
    expect(redirectedTo).toBe("/s/token-ev1");
  });

  it("makes the person joining from the creating browser the creator", async () => {
    fakeDb.tables.events[0].creatorKeyHash = keyedHash("creator", "CREATOR-KEY");
    fakeCookies.set("c_ev1", "CREATOR-KEY");
    await run(() => joinEvent("token-ev1", null, form("たくみ")));
    expect(fakeDb.tables.members[0].isCreator).toBe(true);
  });

  it("makes everyone else a normal member", async () => {
    fakeDb.tables.events[0].creatorKeyHash = keyedHash("creator", "CREATOR-KEY");
    fakeCookies.set("c_ev1", "SOMETHING-ELSE");
    await run(() => joinEvent("token-ev1", null, form("はなこ")));
    expect(fakeDb.tables.members[0].isCreator).toBe(false);
  });

  it("keeps a single creator", async () => {
    fakeDb.tables.events[0].creatorKeyHash = keyedHash("creator", "CREATOR-KEY");
    fakeDb.tables.members.push({ id: "m-old", eventId: "ev1", name: "たくみ", guestCodeHash: "h", isCreator: true, createdAt: new Date() });
    fakeCookies.set("c_ev1", "CREATOR-KEY");
    await run(() => joinEvent("token-ev1", null, form("たくみ2")));
    expect(fakeDb.tables.members.filter((m) => m.isCreator)).toHaveLength(1);
  });

  it("checks the nickname", async () => {
    const { result } = await run(() => joinEvent("token-ev1", null, form("")));
    expect(result).toEqual({ error: "ニックネームを入力してください" });
  });

  it("refuses the 31st member", async () => {
    fakeDb.reset({ events: [event("ev1")], members: members(30, "ev1") });
    const { result } = await run(() => joinEvent("token-ev1", null, form("たくみ")));
    expect(result).toEqual({ error: "この日程は30人まで参加できます。これ以上は参加できません" });
    expect(fakeDb.tables.members).toHaveLength(30);
  });

  it("refuses an expired or unknown event", async () => {
    expect((await run(() => joinEvent("token-old", null, form("たくみ")))).result).toEqual(EVENT_NOT_FOUND);
    expect((await run(() => joinEvent("nope", null, form("たくみ")))).result).toEqual(EVENT_NOT_FOUND);
    expect(fakeDb.tables.members).toHaveLength(0);
  });

  it("stops after 30 joins an hour", async () => {
    for (let i = 0; i < 30; i++) {
      fakeDb.tables.members.length = 0; // 人数の上限に当たらないように
      await run(() => joinEvent("token-ev1", null, form("たくみ")));
    }
    fakeDb.tables.members.length = 0;
    const { result } = await run(() => joinEvent("token-ev1", null, form("たくみ")));
    expect(result).toEqual({ error: "短い時間に何度も参加したため、しばらく参加できません。1時間ほど待ってからお試しください" });
  });

  it("never exceeds MAX_MEMBERS even when 2 people join concurrently at 29 members", async () => {
    fakeDb.reset({ events: [event("ev1")], members: members(29, "ev1") });
    const [r1, r2] = await Promise.all([
      run(() => joinEvent("token-ev1", null, form("人29"))),
      run(() => joinEvent("token-ev1", null, form("人30"))),
    ]);
    expect(fakeDb.tables.members).toHaveLength(30);
    const results = [r1, r2];
    expect(results.filter((r) => r.redirectedTo === "/s/token-ev1?joined=1")).toHaveLength(1);
    expect(results.filter((r) => r.result?.error === "この日程は30人まで参加できます。これ以上は参加できません")).toHaveLength(1);
  });

  it("keeps a single creator even when two join requests race from the creating browser", async () => {
    fakeDb.tables.events[0].creatorKeyHash = keyedHash("creator", "CREATOR-KEY");
    fakeCookies.set("c_ev1", "CREATOR-KEY");
    await Promise.all([
      run(() => joinEvent("token-ev1", null, form("たくみ1"))),
      run(() => joinEvent("token-ev1", null, form("たくみ2"))),
    ]);
    expect(fakeDb.tables.members.filter((m) => m.isCreator)).toHaveLength(1);
  });
});
