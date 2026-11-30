import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeCookies, fakeDb, fakeHeaders } from "@/test/fakes";

vi.mock("next/headers", () => ({ cookies: async () => fakeCookies, headers: async () => fakeHeaders }));
vi.mock("@/lib/prisma", async () => ({ prisma: (await import("@/test/fakes")).fakePrisma }));

const { hashGuestCode, normalizeGuestCode } = await import("./guestCode");
const { findMemberByCode, getMember, isCreatorBrowser, issueCode, listBrowserEvents, readMemberCode, setMemberCookie, verifyCode } =
  await import("./memberSession");
const { keyedHash } = await import("./secretHash");

const TODAY = "2026-11-28";
const event = (id, over = {}) => ({
  id,
  token: `token-${id}`,
  title: `日程 ${id}`,
  rangeStart: "2026-12-01",
  rangeEnd: "2026-12-31",
  askTimeOfDay: false,
  createdAt: new Date("2026-11-01T00:00:00Z"),
  ...over,
});
const member = (id, eventId, code) => ({
  id,
  eventId,
  name: `名前${id}`,
  guestCodeHash: code ? hashGuestCode(normalizeGuestCode(code)) : `unused-${id}`,
  submitted: false,
  voteDate: null,
  voteSlot: null,
  createdAt: new Date("2026-11-01T00:00:00Z"),
});
const CODE_A = "AAAAA-22222";
const CODE_B = "BBBBB-33333";
const CODE_GONE = "CCCCC-44444";

beforeEach(() => {
  fakeDb.reset({
    events: [
      event("ev1", { createdAt: new Date("2026-11-02T00:00:00Z") }),
      event("ev2", { createdAt: new Date("2026-11-03T00:00:00Z") }),
      event("old", { rangeEnd: "2026-10-01" }),
    ],
    members: [member("m1", "ev1", CODE_A), member("m2", "ev2", CODE_B), member("mOld", "old", "DDDDD-55555")],
  });
  fakeCookies.clear();
  fakeHeaders.set("x-forwarded-for", "203.0.113.5");
});

describe("getMember", () => {
  it("returns the member of the event in its cookie", async () => {
    fakeCookies.set("m_ev1", normalizeGuestCode(CODE_A));
    expect((await getMember("ev1"))?.id).toBe("m1");
  });

  it("returns the member only for the event in its cookie", async () => {
    fakeCookies.set("m_ev1", normalizeGuestCode(CODE_B));
    expect(await getMember("ev1")).toBeNull();
  });

  it("returns null when the cookie's member has left", async () => {
    fakeCookies.set("m_ev1", normalizeGuestCode(CODE_GONE));
    expect(await getMember("ev1")).toBeNull();
  });

  it("returns null without a cookie", async () => {
    expect(await getMember("ev1")).toBeNull();
  });
});

describe("codes", () => {
  it("issueCode replaces the old code", async () => {
    const code = await issueCode("m1");
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);
    expect(await findMemberByCode(normalizeGuestCode(CODE_A))).toBeNull();
    expect((await findMemberByCode(normalizeGuestCode(code)))?.id).toBe("m1");
  });

  it("setMemberCookie and readMemberCode keep the code for the event", async () => {
    await setMemberCookie("ev1", CODE_A);
    expect(fakeCookies.get("m_ev1")?.value).toBe("AAAAA22222");
    expect(await readMemberCode("ev1")).toBe(CODE_A);
    expect(await readMemberCode("ev2")).toBeNull();
  });
});

describe("listBrowserEvents", () => {
  it("skips expired events and stale cookies, newest first", async () => {
    fakeCookies.set("m_ev1", normalizeGuestCode(CODE_A));
    fakeCookies.set("m_ev2", normalizeGuestCode(CODE_B));
    fakeCookies.set("m_old", "DDDDD55555");
    fakeCookies.set("m_ev3", normalizeGuestCode(CODE_GONE));
    fakeCookies.set("other", "x");

    expect(await listBrowserEvents(TODAY)).toEqual([
      { token: "token-ev2", title: "日程 ev2", rangeStart: "2026-12-01", rangeEnd: "2026-12-31", nickname: "名前m2" },
      { token: "token-ev1", title: "日程 ev1", rangeStart: "2026-12-01", rangeEnd: "2026-12-31", nickname: "名前m1" },
    ]);
  });

  it("still returns active events even when more than 20 expired cookies appear earlier", async () => {
    const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    const makeCode = (i) => `AAAAAAAA${alphabet[Math.floor(i / alphabet.length)]}${alphabet[i % alphabet.length]}`;
    const expiredEvents = Array.from({ length: 22 }, (_, i) => event(`exp${i}`, { rangeEnd: "2026-10-01" }));
    const membersData = expiredEvents.map((ev, i) => {
      const code = makeCode(i);
      fakeCookies.set(`m_${ev.id}`, code);
      return member(`mExp${i}`, ev.id, code);
    });
    fakeDb.reset({
      events: [...expiredEvents, event("ev1", { createdAt: new Date("2026-11-05T00:00:00Z") })],
      members: [...membersData, member("m1", "ev1", CODE_A)],
    });
    fakeCookies.set("m_ev1", normalizeGuestCode(CODE_A));

    expect(await listBrowserEvents(TODAY)).toEqual([
      { token: "token-ev1", title: "日程 ev1", rangeStart: "2026-12-01", rangeEnd: "2026-12-31", nickname: "名前m1" },
    ]);
  });
});

describe("isCreatorBrowser", () => {
  it("matches only the browser that created the event", async () => {
    const ev = event("ev1", { creatorKeyHash: keyedHash("creator", "secret-key") });
    expect(await isCreatorBrowser(ev)).toBe(false);
    fakeCookies.set("c_ev1", "wrong");
    expect(await isCreatorBrowser(ev)).toBe(false);
    fakeCookies.set("c_ev1", "secret-key");
    expect(await isCreatorBrowser(ev)).toBe(true);
    expect(await isCreatorBrowser(event("ev2"))).toBe(false);
  });
});

describe("verifyCode", () => {
  it("finds the event of the code", async () => {
    expect(await verifyCode("aaaaa-22222")).toEqual({ ok: true, eventId: "ev1", token: "token-ev1", code: "AAAAA22222" });
  });

  it("reports an unknown code", async () => {
    expect(await verifyCode(CODE_GONE)).toEqual({ error: "コードが見つかりません。入力した文字を確かめてください" });
  });

  it("locks out after 10 misses in 15 minutes", async () => {
    for (let i = 0; i < 10; i++) await verifyCode(CODE_GONE);
    expect(await verifyCode(CODE_A)).toEqual({
      error: "コードの入力を何度も間違えたため、しばらく受け付けられません。15分ほど待ってからお試しください",
    });
  });

  it("counts misses per device", async () => {
    for (let i = 0; i < 10; i++) await verifyCode(CODE_GONE);
    fakeHeaders.set("x-forwarded-for", "198.51.100.7");
    expect((await verifyCode(CODE_A)).ok).toBe(true);
  });
});
