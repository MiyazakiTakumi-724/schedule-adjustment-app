"use client";
import { CheckIcon } from "@/components/icons";
import SlotChip from "@/components/SlotChip";
import { formatShortDate } from "@/lib/dates";
import { countAvailable, schedulePhase, tallyVotes, voteCandidates, voteKey } from "@/lib/schedule";

const PART_LABELS = { day: "昼", night: "夜" };
const byDateThenPart = (x, y) => voteKey(x.date, x.part).localeCompare(voteKey(y.date, y.part));

// 投票の欄。全員が提出している間だけ、自分が行ける日（時間帯）の中から1票入れられる。
// 投票は気持ちを伝えるだけで、日程は決まらない
export default function VoteSection({ event, members, me, error, onVote, onClear }) {
  const phase = schedulePhase(members);
  const waiting = members.filter((m) => !m.submitted);

  return (
    <section aria-labelledby="vote" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="vote" className="text-lg font-black">
          この日がいい！（投票）
        </h2>
        <p className="text-sm text-ink-sub">1人1票。投票は気持ちを伝えるだけで、日程は決まりません。</p>
      </div>
      {error}
      {phase === "collecting" ? (
        <p className="rounded-xl bg-paper px-4.5 py-4 text-sm leading-relaxed text-ink-sub">
          {waiting.length > 0 ? (
            <>
              <b className="text-ink">{waiting.map((m) => `${m.name}さん`).join("、")}</b>
              が提出すると投票できます。
            </>
          ) : (
            "参加した人が全員提出すると、投票できます。"
          )}
        </p>
      ) : (
        <VoteList event={event} members={members} me={me} onVote={onVote} onClear={onClear} />
      )}
    </section>
  );
}

function VoteList({ event, members, me, onVote, onClear }) {
  const tally = tallyVotes(event, members);
  const votesOf = new Map(tally.map((t) => [voteKey(t.date, t.part), t.voterIds]));
  const names = new Map(members.map((m) => [m.id, m.name]));
  const myKeys = new Set(me ? voteCandidates(event, me).map((c) => voteKey(c.date, c.part)) : []);
  const myVoteKey = me?.voteDate ? voteKey(me.voteDate, me.voteSlot ?? null) : null;

  // 自分が選べる候補と、だれかが票を入れた候補を、日付順に1つの一覧にする
  const rows = new Map();
  for (const c of me ? voteCandidates(event, me) : []) rows.set(voteKey(c.date, c.part), c);
  for (const t of tally) rows.set(voteKey(t.date, t.part), { date: t.date, part: t.part });
  const list = [...rows.values()].sort(byDateThenPart);
  const top = Math.max(0, ...tally.map((t) => t.voterIds.length));

  if (list.length === 0) {
    return <p className="rounded-xl bg-paper px-4.5 py-4 text-sm text-ink-sub">行ける日がまだありません。</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {list.map(({ date, part }) => {
        const key = voteKey(date, part);
        const voters = votesOf.get(key) ?? [];
        const mine = key === myVoteKey;
        const canVote = myKeys.has(key);
        const leading = top > 0 && voters.length === top;
        return (
          <li key={key}>
            <button
              type="button"
              disabled={!canVote}
              aria-pressed={mine}
              onClick={() => (mine ? onClear() : onVote(date, part))}
              className={`flex w-full items-center gap-3 rounded-xl border-[1.5px] px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default ${
                mine ? "border-primary bg-line-soft" : leading ? "border-primary/40 bg-paper" : "border-transparent bg-paper"
              } ${canVote ? "hover:border-primary" : ""}`}>
              <span
                aria-hidden="true"
                className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                  mine ? "border-primary bg-primary text-white" : canVote ? "border-line-dashed" : "border-transparent"
                }`}>
                {mine && <CheckIcon />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-1.5 font-bold">
                  {formatShortDate(date)}
                  {part && (
                    <>
                      <SlotChip slot={part} timeOfDay size="sm" />
                      {PART_LABELS[part]}
                    </>
                  )}
                  {leading && <span className="ml-1 rounded-full bg-primary px-2 py-0.5 text-[11px] text-white">いちばん人気</span>}
                </span>
                <span className="truncate text-xs text-ink-muted">
                  行ける {countAvailable(members, date, part)}人
                  {voters.length > 0 && <>・{voters.map((id) => names.get(id)).join("、")}</>}
                  {me && !canVote && "・あなたは行けない日"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <b className="text-xl text-primary">{voters.length}</b>
                <span className="text-xs text-ink-muted">票</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
