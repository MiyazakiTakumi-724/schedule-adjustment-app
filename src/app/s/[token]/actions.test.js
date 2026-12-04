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

const {
  castVote,
  clearDecision,
  clearVote,
  decideSchedule,
  getMyRecoveryCode,
  leaveEvent,
  reissueCode,
  removeMember,
  renameMember,
  replaceAvailability,
  setAvailability,
  submitAvailability,
  unsubmitAvailability,
} = await import("./actions");
const { EVENT_NOT_FOUND } = await import("@/lib/events");
const { hashGuestCode, normalizeGuestCode } = await import("@/lib/guestCode");
const { findMemberByCode } = await import("@/lib/memberSession");

const NOT_MEMBER = { error: "この日程に参加していません。ページを読み込み直してください" };
const INVALID_INPUT = { error: "入力内容を確認してください" };
const CODE_A = "AAAAA22222";
const CODE_OTHER = "CCCCC44444";

const event = (id, over = {}) => ({
  id,
  token: `token-${id}`,
  title: id,
  rangeStart: "2026-12-01",
  rangeEnd: "2026-12-31",
  askTimeOfDay: true,
  createdAt: new Date("2026-11-01T00:00:00Z"),
  ...over,
});
const member = (id, eventId, code, over = {}) => ({
  id,
  eventId,
  name: id,
  guestCodeHash: hashGuestCode(code),
  submitted: false,
  voteDate: null,
  voteSlot: null,
  createdAt: new Date(`2026-11-0${id === "a" ? 1 : 2}T00:00:00Z`),
  ...over,
});
const days = (memberId) =>
  fakeDb.tables.availability
    .filter((row) => row.memberId === memberId)
    .map(({ date, slot }) => [date, slot])
    .sort();
const me = () => fakeDb.tables.members.find((m) => m.id === "a");
const run = async (action) => {
  try {
    return { result: await action() };
  } catch (error) {
    if (error.url) return { redirectedTo: error.url };
    throw error;
  }
};
const form = (nickname) => {
  const f = new FormData();
  f.set("nickname", nickname);
  return f;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-28T03:00:00Z"));
  fakeDb.reset({
    events: [event("ev"), event("plain", { askTimeOfDay: false }), event("other"), event("old", { rangeEnd: "2026-10-01" })],
    members: [
      member("a", "ev", CODE_A),
      member("b", "ev", "BBBBB33333"),
      member("x", "other", CODE_OTHER),
      member("p", "plain", "DDDDD55555"),
      member("o", "old", "EEEEE66666"),
    ],
    availability: [{ id: "b1", memberId: "b", date: "2026-12-05", slot: "night" }],
  });
  fakeCookies.clear();
  fakeCookies.set("m_ev", CODE_A);
});
afterEach(() => vi.useRealTimers());

// b も提出して、全員がそろった状態にする
const everyoneSubmitted = () => fakeDb.tables.members.forEach((m) => (m.submitted = true));

describe("who can change what", () => {
  it("only changes my own availability", async () => {
    expect(await setAvailability("ev", "2026-12-05", "day")).toEqual({ ok: true });
    expect(days("a")).toEqual([["2026-12-05", "day"]]);
    expect(days("b")).toEqual([["2026-12-05", "night"]]);
  });

  it("refuses someone without the cookie", async () => {
    fakeCookies.clear();
    expect(await setAvailability("ev", "2026-12-05", "day")).toEqual(NOT_MEMBER);
    expect(await castVote("ev", "2026-12-05", "night")).toEqual(NOT_MEMBER);
    expect(days("a")).toEqual([]);
  });

  it("refuses a member of another event", async () => {
    fakeCookies.clear();
    fakeCookies.set("m_ev", CODE_OTHER);
    expect(await setAvailability("ev", "2026-12-05", "day")).toEqual(NOT_MEMBER);
  });

  it("refuses an expired event", async () => {
    fakeCookies.set("m_old", "EEEEE66666");
    expect(await setAvailability("old", "2026-09-05", "both")).toEqual(EVENT_NOT_FOUND);
  });
});

describe("availability", () => {
  it("changes and removes a day", async () => {
    await setAvailability("ev", "2026-12-05", "day");
    await setAvailability("ev", "2026-12-05", "both");
    expect(days("a")).toEqual([["2026-12-05", "both"]]);
    await setAvailability("ev", "2026-12-05", null);
    expect(days("a")).toEqual([]);
  });

  it("refuses changes after submitting", async () => {
    me().submitted = true;
    expect(await setAvailability("ev", "2026-12-05", "day")).toEqual({ error: "提出済みです。変えるときは「修正する」を押してください" });
    expect(await replaceAvailability("ev", [])).toEqual({ error: "提出済みです。変えるときは「修正する」を押してください" });
  });

  it("refuses dates outside the range and wrong slots", async () => {
    expect(await setAvailability("ev", "2027-01-01", "day")).toEqual(INVALID_INPUT);
    expect(await setAvailability("ev", "2026-12-05", "morning")).toEqual(INVALID_INPUT);
    expect(await setAvailability("ev", "12/5", "day")).toEqual(INVALID_INPUT);
    fakeCookies.set("m_plain", "DDDDD55555");
    expect(await setAvailability("plain", "2026-12-05", "day")).toEqual(INVALID_INPUT);
    expect(await setAvailability("plain", "2026-12-05", "both")).toEqual({ ok: true });
  });

  it("replaceAvailability swaps the whole list", async () => {
    await setAvailability("ev", "2026-12-05", "day");
    await setAvailability("ev", "2026-12-06", "night");
    await setAvailability("ev", "2026-12-07", "both");
    expect(await replaceAvailability("ev", [{ date: "2026-12-12", slot: "both" }])).toEqual({ ok: true });
    expect(days("a")).toEqual([["2026-12-12", "both"]]);
    expect(days("b")).toEqual([["2026-12-05", "night"]]);
  });

  it("replaceAvailability refuses a bad entry and keeps the old list", async () => {
    await setAvailability("ev", "2026-12-05", "day");
    expect(await replaceAvailability("ev", [{ date: "2026-12-12", slot: "both" }, { date: "2027-02-01", slot: "day" }])).toEqual(
      INVALID_INPUT
    );
    expect(await replaceAvailability("ev", "nope")).toEqual(INVALID_INPUT);
    expect(days("a")).toEqual([["2026-12-05", "day"]]);
  });

  it("submits and unsubmits", async () => {
    expect(await submitAvailability("ev")).toEqual({ ok: true });
    expect(me().submitted).toBe(true);
    expect(await unsubmitAvailability("ev")).toEqual({ ok: true });
    expect(me().submitted).toBe(false);
  });

  it("refuses concurrent availability writes when submitAvailability runs simultaneously", async () => {
    const [submitRes, setRes] = await Promise.all([submitAvailability("ev"), setAvailability("ev", "2026-12-08", "day")]);
    expect(submitRes).toEqual({ ok: true });
    expect(setRes).toEqual({ error: "提出済みです。変えるときは「修正する」を押してください" });
    expect(days("a")).toEqual([]);
  });
});

describe("voting", () => {
  beforeEach(async () => {
    await setAvailability("ev", "2026-12-05", "night");
    await setAvailability("ev", "2026-12-06", "both");
  });

  it("castVote needs everyone submitted", async () => {
    me().submitted = true;
    expect(await castVote("ev", "2026-12-06", "night")).toEqual({ error: "全員が提出すると投票できます" });
    expect(me().voteDate).toBe(null);
  });

  it("castVote needs my own slot", async () => {
    everyoneSubmitted();
    expect(await castVote("ev", "2026-12-05", "day")).toEqual({ error: "自分が行ける日（時間帯）の中から選んでください" });
    expect(await castVote("ev", "2026-12-05", null)).toEqual({ error: "自分が行ける日（時間帯）の中から選んでください" });
  });

  it("castVote and clearVote set and clear my vote", async () => {
    everyoneSubmitted();
    expect(await castVote("ev", "2026-12-06", "night")).toEqual({ ok: true });
    expect(me()).toMatchObject({ voteDate: "2026-12-06", voteSlot: "night" });
    expect(await clearVote("ev")).toEqual({ ok: true });
    expect(me()).toMatchObject({ voteDate: null, voteSlot: null });
  });

  it("resubmitting drops a vote that no longer fits", async () => {
    everyoneSubmitted();
    await castVote("ev", "2026-12-06", "night");
    await unsubmitAvailability("ev");
    await setAvailability("ev", "2026-12-06", "day");
    await submitAvailability("ev");
    expect(me()).toMatchObject({ voteDate: null, voteSlot: null });
  });

  it("resubmitting keeps a vote that still fits", async () => {
    everyoneSubmitted();
    await castVote("ev", "2026-12-06", "night");
    await unsubmitAvailability("ev");
    await setAvailability("ev", "2026-12-07", "day");
    await submitAvailability("ev");
    expect(me()).toMatchObject({ voteDate: "2026-12-06", voteSlot: "night" });
  });
});

describe("my settings", () => {
  it("renameMember checks the nickname", async () => {
    expect(await renameMember("ev", null, form("あ".repeat(11)))).toEqual({ error: "ニックネームは10文字以内で入力してください" });
    expect(await renameMember("ev", null, form(" はなこ "))).toEqual({ ok: true });
    expect(me().name).toBe("はなこ");
  });

  it("leaveEvent removes me and my cookie", async () => {
    await setAvailability("ev", "2026-12-05", "day");
    const { redirectedTo } = await run(() => leaveEvent("ev"));
    expect(fakeDb.tables.members.map((m) => m.id)).not.toContain("a");
    expect(days("a")).toEqual([]);
    expect(fakeCookies.get("m_ev")).toBeUndefined();
    expect(redirectedTo).toBe("/s/token-ev");
  });

  it("reissueCode invalidates the old code", async () => {
    const { redirectedTo } = await run(() => reissueCode("ev"));
    expect(redirectedTo).toBe("/s/token-ev?reissued=1");
    expect(await findMemberByCode(CODE_A)).toBeNull();
    const newCode = fakeCookies.get("m_ev")?.value;
    expect(newCode).not.toBe(CODE_A);
    expect((await findMemberByCode(normalizeGuestCode(newCode)))?.id).toBe("a");
  });

  it("getMyRecoveryCode returns the formatted current code without invalidating it", async () => {
    expect(await getMyRecoveryCode("ev")).toEqual({ ok: true, code: "AAAAA-22222" });
    expect((await findMemberByCode(CODE_A))?.id).toBe("a");
    fakeCookies.clear();
    expect(await getMyRecoveryCode("ev")).toEqual(NOT_MEMBER);
  });
});

describe("deciding the date", () => {
  const event = () => fakeDb.tables.events.find((e) => e.id === "ev");
  const ONLY_CREATOR = { error: "日程を確定できるのは作成者だけです" };

  it("lets only the creator decide and clear", async () => {
    expect(await decideSchedule("ev", "2026-12-06", "night")).toEqual(ONLY_CREATOR);
    expect(event().decidedDate ?? null).toBe(null);

    me().isCreator = true;
    expect(await decideSchedule("ev", "2026-12-06", "night")).toEqual({ ok: true });
    expect(event()).toMatchObject({ decidedDate: "2026-12-06", decidedSlot: "night" });

    expect(await decideSchedule("ev", "2026-12-12", "day")).toEqual({ ok: true });
    expect(event()).toMatchObject({ decidedDate: "2026-12-12", decidedSlot: "day" });

    expect(await clearDecision("ev")).toEqual({ ok: true });
    expect(event()).toMatchObject({ decidedDate: null, decidedSlot: null });
  });

  it("does not let others clear the decision", async () => {
    event().decidedDate = "2026-12-06";
    event().decidedSlot = "night";
    expect(await clearDecision("ev")).toEqual(ONLY_CREATOR);
    expect(event().decidedDate).toBe("2026-12-06");
  });

  it("refuses a date outside the event or a wrong time of day", async () => {
    me().isCreator = true;
    expect(await decideSchedule("ev", "2027-01-05", "night")).toEqual(INVALID_INPUT);
    expect(await decideSchedule("ev", "2026-12-06", null)).toEqual(INVALID_INPUT);
    expect(await decideSchedule("ev", "2026-12-06", "both")).toEqual(INVALID_INPUT);
  });
});

describe("removing members as creator", () => {
  it("refuses non-creators", async () => {
    expect(await removeMember("ev", "b")).toEqual({ error: "メンバーを外せるのは作成者だけです" });
    expect(fakeDb.tables.members.some((m) => m.id === "b")).toBe(true);
  });

  it("removes an unsubmitted or duplicate member and cascades their availability", async () => {
    me().isCreator = true;
    expect(await removeMember("ev", "b")).toEqual({ ok: true });
    expect(fakeDb.tables.members.some((m) => m.id === "b")).toBe(false);
    expect(days("b")).toEqual([]);
  });

  it("refuses removing self or members from another event", async () => {
    me().isCreator = true;
    expect(await removeMember("ev", "a")).toEqual({ error: "自分自身は「このプロジェクトから抜ける」から抜けてください" });
    expect(await removeMember("ev", "x")).toEqual({ error: "メンバーが見つかりません。ページを読み込み直してください" });
    expect(fakeDb.tables.members.some((m) => m.id === "x")).toBe(true);
    expect(fakeDb.tables.members.some((m) => m.id === "a")).toBe(true);
  });

  it("refuses invalid member ids", async () => {
    me().isCreator = true;
    expect(await removeMember("ev", "")).toEqual(INVALID_INPUT);
    expect(await removeMember("ev", null)).toEqual(INVALID_INPUT);
  });
});
