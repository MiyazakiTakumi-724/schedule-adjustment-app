import { describe, expect, it } from "vitest";
import { checkNickname, parseEventForm } from "./eventInput";

const TODAY = "2026-11-28";
const form = (fields) => {
  const f = new FormData();
  Object.entries(fields).forEach(([key, value]) => f.set(key, value));
  return f;
};
const ok = { title: " 忘年会 ", rangeStart: "2026-12-01", rangeEnd: "2026-12-31" };
const parse = (fields) => parseEventForm(form(fields), TODAY);

describe("parseEventForm", () => {
  it("trims the title and reads the period", () => {
    expect(parse(ok)).toEqual({
      data: { title: "忘年会", rangeStart: "2026-12-01", rangeEnd: "2026-12-31", askTimeOfDay: false },
    });
  });

  it("reads the time of day checkbox", () => {
    expect(parse({ ...ok, askTimeOfDay: "on" }).data.askTimeOfDay).toBe(true);
  });

  it("allows an event that starts today", () => {
    expect(parse({ ...ok, rangeStart: TODAY }).data).toBeDefined();
  });

  it("requires a title", () => {
    expect(parse({ ...ok, title: "  " })).toEqual({ error: "タイトルを入力してください" });
  });

  it("limits the title to 30 characters", () => {
    expect(parse({ ...ok, title: "あ".repeat(30) }).data).toBeDefined();
    expect(parse({ ...ok, title: "あ".repeat(31) })).toEqual({ error: "タイトルは30文字以内で入力してください" });
  });

  it("requires both dates", () => {
    expect(parse({ ...ok, rangeEnd: "" })).toEqual({ error: "期間の開始日と終了日を入力してください" });
    expect(parse({ ...ok, rangeStart: "2026-02-30" })).toEqual({ error: "期間の開始日と終了日を入力してください" });
  });

  it("refuses a start before today", () => {
    expect(parse({ ...ok, rangeStart: "2026-11-27" })).toEqual({ error: "開始日は今日以降にしてください" });
  });

  it("refuses an end before the start", () => {
    expect(parse({ ...ok, rangeEnd: "2026-11-30" })).toEqual({ error: "終了日は開始日以降にしてください" });
  });

  it("limits the period to 92 days", () => {
    expect(parse({ ...ok, rangeEnd: "2027-03-02" }).data).toBeDefined();
    expect(parse({ ...ok, rangeEnd: "2027-03-03" })).toEqual({ error: "期間は3か月（92日）以内にしてください" });
  });
});

describe("checkNickname", () => {
  it("requires a nickname of up to 10 characters", () => {
    expect(checkNickname("")).toEqual({ error: "ニックネームを入力してください" });
    expect(checkNickname("あ".repeat(11))).toEqual({ error: "ニックネームは10文字以内で入力してください" });
    expect(checkNickname("たくみ")).toBe(null);
  });
});
