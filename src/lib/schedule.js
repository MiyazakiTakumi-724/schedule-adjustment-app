import { addDays, daysBetween, isValidDate } from "./dates";

// 日程調整のルール。画面とサーバーの両方で、同じ関数で判定する
//
// - member は { id, submitted, voteDate, voteSlot, availability: [{ date, slot }] }
// - event は { rangeStart, rangeEnd, askTimeOfDay }
// - slot（行ける日に付けたもの）は "day"（昼）・"night"（夜）・"both"（両方）。
//   時間帯を聞かない日程では、行ける日は必ず "both"
// - part（数える・投票する時間帯）は "day"・"night"、時間帯を聞かない日程では null（その日）

export const MAX_RANGE_DAYS = 92; // 行ける日を聞く期間は3か月まで
export const KEEP_DAYS_AFTER_END = 30; // 期間が終わって30日たったら消える
export const MAX_MEMBERS = 30; // 1つの日程に参加できる人数
export const SLOTS = ["day", "night", "both"];
export const SLOT_LABELS = { day: "昼", night: "夜", both: "両" };
export const PART_LABELS = { day: "昼", night: "夜" };

// その日程で数える時間帯
export function partsOf(event) {
  return event.askTimeOfDay ? ["day", "night"] : [null];
}

// 付けたもの（slot）が、その時間帯（part）に行けることを表すか
export function covers(slot, part) {
  if (!slot) return false;
  if (part === null) return true;
  return slot === "both" || slot === part;
}

// その人がその日に付けたもの（なければ null）
export function slotOn(member, date) {
  return member.availability.find((a) => a.date === date)?.slot ?? null;
}

// 日程調整の段階。参加している全員が提出している間だけ投票できる
// - "collecting" : まだ提出していない人がいる（参加者がいないときも）
// - "voting"     : 全員が提出している
export function schedulePhase(members) {
  return members.length > 0 && members.every((m) => m.submitted) ? "voting" : "collecting";
}

const submittedOf = (members) => members.filter((m) => m.submitted);

// その日・時間帯に行ける人数。まだ提出していない人の選びかけの日は数えない
export function countAvailable(members, date, part) {
  return submittedOf(members).filter((m) => covers(slotOn(m, date), part)).length;
}

// 提出した人（2人以上）が全員行ける日・時間帯か。1人だけだと、その人の行ける日すべてが当てはまってしまうので数えない
export function isAllAvailable(members, date, part) {
  const submitted = submittedOf(members);
  return submitted.length >= 2 && countAvailable(members, date, part) === submitted.length;
}

export const inRange = (event, date) =>
  isValidDate(date) && daysBetween(event.rangeStart, date) >= 0 && daysBetween(date, event.rangeEnd) >= 0;

const PART_ORDER = { day: 0, night: 1 };
const byDateThenPart = (x, y) =>
  x.date < y.date ? -1 : x.date > y.date ? 1 : (PART_ORDER[x.part] ?? 0) - (PART_ORDER[y.part] ?? 0);

// 自分が投票できる候補（自分が行ける日・時間帯）。日付順、同じ日は昼が先
export function voteCandidates(event, member) {
  return member.availability
    .filter((a) => inRange(event, a.date))
    .flatMap((a) => partsOf(event).filter((part) => covers(a.slot, part)).map((part) => ({ date: a.date, part })))
    .sort(byDateThenPart);
}

// その日程の候補として正しい日・時間帯か（期間の中で、時間帯を聞く日程なら昼か夜、聞かない日程なら null）
export function isSlotInEvent(event, date, part) {
  return inRange(event, date) && partsOf(event).includes(part);
}

// その票を受け付けてよいか（提出していて、期間の中の、自分が行ける日・時間帯）
export function isVoteValid(event, member, date, part) {
  if (!member.submitted || !isSlotInEvent(event, date, part)) return false;
  return covers(slotOn(member, date), part);
}

// 票の候補を見分けるためのキー
export function voteKey(date, part) {
  return `${date}:${part ?? "all"}`;
}

// 票を集計する。数えるのは、提出していて、今の行ける日と合っている票だけ
export function tallyVotes(event, members) {
  const tally = new Map();
  for (const member of members) {
    if (!member.voteDate) continue;
    const part = member.voteSlot ?? null;
    if (!isVoteValid(event, member, member.voteDate, part)) continue;
    const key = voteKey(member.voteDate, part);
    if (!tally.has(key)) tally.set(key, { date: member.voteDate, part, voterIds: [] });
    tally.get(key).voterIds.push(member.id);
  }
  return [...tally.values()].sort(byDateThenPart);
}

// 日程希望の一覧：提出した人のだれかが行ける日・時間帯をすべて並べる。
// 長くなるので、票の多い順 → 行ける人の多い順 → 日付順にして、上のほうだけ見ても候補が分かるようにする
export function slotOptions(event, members) {
  const votes = new Map(tallyVotes(event, members).map((t) => [voteKey(t.date, t.part), t.voterIds]));
  const parts = partsOf(event);
  const counts = new Map();
  for (const member of submittedOf(members)) {
    for (const { date, slot } of member.availability) {
      if (!inRange(event, date)) continue;
      for (const part of parts) {
        if (!covers(slot, part)) continue;
        const key = voteKey(date, part);
        const existing = counts.get(key);
        if (existing) existing.count += 1;
        else counts.set(key, { date, part, count: 1 });
      }
    }
  }
  const options = [...counts.entries()].map(([key, item]) => ({
    ...item,
    voterIds: votes.get(key) ?? [],
  }));
  return options.sort((x, y) => y.voterIds.length - x.voterIds.length || y.count - x.count || byDateThenPart(x, y));
}

// これより前に終わった日程は期限切れ（rangeEnd < expiryCutoff(today)）
export function expiryCutoff(today) {
  return addDays(today, -KEEP_DAYS_AFTER_END);
}

// 期間が終わって30日たった日程か
export function isExpired(event, today) {
  return event.rangeEnd < expiryCutoff(today);
}
