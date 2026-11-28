import { describe, expect, it } from "vitest";
import {
  countAvailable,
  covers,
  expiryCutoff,
  isAllAvailable,
  isExpired,
  isSlotInEvent,
  isVoteValid,
  partsOf,
  schedulePhase,
  slotOptions,
  slotOn,
  tallyVotes,
  voteCandidates,
  voteKey,
} from "./schedule";

const ev = (over = {}) => ({ rangeStart: "2026-12-01", rangeEnd: "2026-12-31", askTimeOfDay: true, ...over });
const m = (id, submitted, days = [], vote = [null, null]) => ({
  id,
  submitted,
  availability: days.map(([date, slot]) => ({ date, slot })),
  voteDate: vote[0],
  voteSlot: vote[1],
});
const a = m("a", true, [["2026-12-05", "both"], ["2026-12-06", "night"]], ["2026-12-06", "night"]);
const b = m("b", true, [["2026-12-05", "night"], ["2026-12-06", "night"]], ["2026-12-06", "night"]);
const c = m("c", false, [["2026-12-05", "day"]], ["2026-12-05", "day"]);
const d = m("d", true, [["2026-12-05", "night"]], ["2026-12-05", "day"]); // 行ける日と合わない票

describe("time of day", () => {
  it("lets both cover day and night", () => {
    expect(covers("both", "day")).toBe(true);
    expect(covers("both", "night")).toBe(true);
    expect(covers("day", "night")).toBe(false);
    expect(covers("night", null)).toBe(true);
    expect(covers(null, "day")).toBe(false);
  });

  it("asks day and night only when the event asks for the time of day", () => {
    expect(partsOf(ev())).toEqual(["day", "night"]);
    expect(partsOf(ev({ askTimeOfDay: false }))).toEqual([null]);
  });

  it("reads a member's slot on a date", () => {
    expect(slotOn(a, "2026-12-05")).toBe("both");
    expect(slotOn(a, "2026-12-07")).toBe(null);
  });
});

describe("schedulePhase", () => {
  it("opens voting only while everyone has submitted", () => {
    expect(schedulePhase([])).toBe("collecting");
    expect(schedulePhase([a])).toBe("voting");
    expect(schedulePhase([a, c])).toBe("collecting");
  });
});

describe("counting", () => {
  it("counts only submitted members, both counting for day and night", () => {
    expect(countAvailable([a, b, c], "2026-12-05", "day")).toBe(1);
    expect(countAvailable([a, b, c], "2026-12-05", "night")).toBe(2);
    expect(countAvailable([a, b, c], "2026-12-05", null)).toBe(2);
  });

  it("marks a slot everyone submitted can make, with at least two people", () => {
    expect(isAllAvailable([a, b, c], "2026-12-05", "night")).toBe(true);
    expect(isAllAvailable([a, b, c], "2026-12-05", "day")).toBe(false);
    expect(isAllAvailable([a], "2026-12-05", "night")).toBe(false);
  });
});

describe("voting", () => {
  it("offers my own available slots in the range as vote candidates", () => {
    const me = m("me", true, [["2026-12-06", "both"], ["2026-12-05", "day"], ["2027-01-02", "day"]]);
    expect(voteCandidates(ev(), me)).toEqual([
      { date: "2026-12-05", part: "day" },
      { date: "2026-12-06", part: "day" },
      { date: "2026-12-06", part: "night" },
    ]);
    expect(voteCandidates(ev({ askTimeOfDay: false }), m("x", true, [["2026-12-06", "both"]]))).toEqual([
      { date: "2026-12-06", part: null },
    ]);
  });

  it("accepts a vote only for my own submitted slot", () => {
    expect(isVoteValid(ev(), a, "2026-12-05", "day")).toBe(true);
    expect(isVoteValid(ev(), b, "2026-12-05", "day")).toBe(false);
    expect(isVoteValid(ev(), c, "2026-12-05", "day")).toBe(false);
    expect(isVoteValid(ev(), a, "2026-12-05", null)).toBe(false);
    expect(isVoteValid(ev({ askTimeOfDay: false }), a, "2026-12-05", "day")).toBe(false);
    expect(isVoteValid(ev(), m("z", true, [["2027-01-02", "day"]]), "2027-01-02", "day")).toBe(false);
  });

  it("keys a vote by date and part", () => {
    expect(voteKey("2026-12-06", "night")).toBe("2026-12-06:night");
    expect(voteKey("2026-12-06", null)).toBe("2026-12-06:all");
  });

  it("tallies only valid votes of submitted members", () => {
    expect(tallyVotes(ev(), [a, b, c, d])).toEqual([{ date: "2026-12-06", part: "night", voterIds: ["a", "b"] }]);
  });

  it("orders the tally by date, day before night", () => {
    const x = m("x", true, [["2026-12-06", "both"]], ["2026-12-06", "night"]);
    const y = m("y", true, [["2026-12-06", "day"]], ["2026-12-06", "day"]);
    const z = m("z", true, [["2026-12-02", "night"]], ["2026-12-02", "night"]);
    expect(tallyVotes(ev(), [x, y, z]).map((t) => voteKey(t.date, t.part))).toEqual([
      "2026-12-02:night",
      "2026-12-06:day",
      "2026-12-06:night",
    ]);
  });
});

describe("expiry", () => {
  it("expires an event 30 days after it ends", () => {
    expect(isExpired(ev({ rangeEnd: "2026-11-01" }), "2026-12-01")).toBe(false);
    expect(isExpired(ev({ rangeEnd: "2026-11-01" }), "2026-12-02")).toBe(true);
    expect(expiryCutoff("2026-12-02")).toBe("2026-11-02");
  });
});

describe("slots", () => {
  it("accepts only a date in the range with a part the event asks for", () => {
    expect(isSlotInEvent(ev(), "2026-12-05", "night")).toBe(true);
    expect(isSlotInEvent(ev(), "2026-12-05", null)).toBe(false);
    expect(isSlotInEvent(ev(), "2027-01-05", "night")).toBe(false);
    expect(isSlotInEvent(ev(), "12/5", "night")).toBe(false);
    expect(isSlotInEvent(ev({ askTimeOfDay: false }), "2026-12-05", null)).toBe(true);
    expect(isSlotInEvent(ev({ askTimeOfDay: false }), "2026-12-05", "day")).toBe(false);
  });

  it("lists every slot someone can make, most votes and most people first", () => {
    // a・b の票は 12/6 夜（d の票は行ける日と合わないので数えない）。12/5 夜は3人、12/5 昼は1人
    expect(slotOptions(ev(), [a, b, c, d])).toEqual([
      { date: "2026-12-06", part: "night", count: 2, voterIds: ["a", "b"] },
      { date: "2026-12-05", part: "night", count: 3, voterIds: [] },
      { date: "2026-12-05", part: "day", count: 1, voterIds: [] },
    ]);
  });

  it("lists whole days when the event does not ask for the time of day", () => {
    const x = m("x", true, [["2026-12-06", "both"]], ["2026-12-06", null]);
    const y = m("y", true, [["2026-12-06", "both"], ["2026-12-07", "both"]]);
    expect(slotOptions(ev({ askTimeOfDay: false }), [x, y])).toEqual([
      { date: "2026-12-06", part: null, count: 2, voterIds: ["x"] },
      { date: "2026-12-07", part: null, count: 1, voterIds: [] },
    ]);
  });
});
