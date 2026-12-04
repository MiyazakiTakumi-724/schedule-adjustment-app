"use client";
import { CheckIcon } from "@/components/icons";
import SlotChip from "@/components/SlotChip";
import { formatShortDate } from "@/lib/dates";
import { PART_LABELS, schedulePhase, slotOptions, voteCandidates, voteKey } from "@/lib/schedule";

// これより多いときは、上のほうだけ見せて、残りは枠の中でスクロールして見る
const FOLD_AFTER = 5;

// 日程希望の欄。提出した人のだれかが行ける日（時間帯）を、票の多い順に並べる。
// 全員が提出している間だけ、自分が行ける日の中から1票入れられる。作成者には「この日に確定」も出す
export default function VoteSection({
  event,
  members,
  me,
  decided,
  error,
  onVote,
  onClear,
  onDecide,
  onClearDecision,
  onManageMembers,
}) {
  const phase = schedulePhase(members);
  const waiting = members.filter((m) => !m.submitted);
  const options = slotOptions(event, members);
  const names = new Map(members.map((m) => [m.id, m.name]));
  const myKeys = new Set(me?.submitted ? voteCandidates(event, me).map((c) => voteKey(c.date, c.part)) : []);
  const myVoteKey = me?.voteDate ? voteKey(me.voteDate, me.voteSlot ?? null) : null;
  const decidedKey = decided ? voteKey(decided.date, decided.part) : null;
  const top = Math.max(0, ...options.map((o) => o.voterIds.length));
  const isCreator = Boolean(me?.isCreator);

  return (
    <section aria-labelledby="vote" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="vote" className="text-lg font-black">
          日程希望
        </h2>
        <p className="phrase text-sm text-ink-sub">
          1人1票。作成者が、みんなの希望を見て日程を決めます。
          {isCreator && "（あなたが作成者です）"}
        </p>
      </div>
      {error}
      {decided && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-xl border-[1.5px] border-primary bg-line-soft px-4.5 py-3">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-bold text-primary-hover">決まった日程</span>
            <DecidedLabel event={event} decided={decided} />
          </span>
          {isCreator && (
            <button
              type="button"
              onClick={onClearDecision}
              className="inline-flex min-h-10 shrink-0 items-center px-2 text-xs font-bold whitespace-nowrap text-ink-muted transition-colors hover:text-danger focus-visible:outline-2 focus-visible:outline-primary">
              確定を取り消す
            </button>
          )}
        </div>
      )}
      {phase === "collecting" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper px-4.5 py-3.5 text-sm leading-relaxed text-ink-sub">
          <p>
            {waiting.length > 0 ? (
              <>
                <b className="text-ink">{waiting.map((m) => `${m.name}さん`).join("、")}</b>
                が提出すると投票できます。
              </>
            ) : (
              "参加した人が全員提出すると、投票できます。"
            )}
          </p>
          {isCreator && waiting.some((m) => m.id !== me?.id) && (
            <button
              type="button"
              onClick={onManageMembers}
              className="inline-flex min-h-11 shrink-0 items-center text-xs font-bold text-primary transition-colors hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-primary">
              未提出の人を外す
            </button>
          )}
        </div>
      )}

      {options.length === 0 ? (
        <p className="rounded-xl bg-paper px-4.5 py-4 text-sm text-ink-sub">提出した人の行ける日が、ここに並びます。</p>
      ) : (
        <>
          <ul
            aria-label="日程の候補"
            className={`flex flex-col gap-2 ${options.length > FOLD_AFTER ? "max-h-[23rem] overflow-y-auto overscroll-contain rounded-xl pr-1" : ""}`}>
            {options.map(({ date, part, count, voterIds }) => {
              const key = voteKey(date, part);
              const mine = key === myVoteKey;
              const canVote = phase === "voting" && myKeys.has(key);
              const leading = top > 0 && voterIds.length === top;
              const isDecided = key === decidedKey;
              return (
                <li
                  key={key}
                  className={`flex items-stretch gap-2 rounded-xl border-[1.5px] bg-paper ${
                    isDecided ? "border-primary" : mine ? "border-primary/60" : leading ? "border-primary/30" : "border-transparent"
                  }`}>
                  <button
                    type="button"
                    disabled={!canVote}
                    aria-pressed={mine}
                    aria-label={`${formatShortDate(date)}${part ? ` ${PART_LABELS[part]}` : ""} 行ける${count}人 ${voterIds.length}票${
                      mine ? "（投票済み・押すと取り消し）" : canVote ? "（押して投票）" : ""
                    }`}
                    onClick={() => (mine ? onClear() : onVote(date, part))}
                    className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default ${
                      mine ? "bg-line-soft" : canVote ? "hover:bg-ground/60" : ""
                    }`}>
                    <span
                      aria-hidden="true"
                      className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                        mine ? "border-primary bg-primary text-white" : canVote ? "border-line-dashed" : "border-transparent"
                      }`}>
                      {mine && <CheckIcon />}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-bold">
                        {formatShortDate(date)}
                        {part && (
                          <>
                            <SlotChip slot={part} timeOfDay size="sm" />
                            {PART_LABELS[part]}
                          </>
                        )}
                        {isDecided && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] text-white">確定</span>}
                        {!isDecided && leading && (
                          <span className="rounded-full bg-line-soft px-2 py-0.5 text-[11px] font-bold text-primary-hover">いちばん人気</span>
                        )}
                      </span>
                      <span className="truncate text-xs text-ink-muted">
                        行ける {count}人
                        {voterIds.length > 0 && <>・{voterIds.map((id) => names.get(id)).join("、")}</>}
                        {phase === "voting" && me?.submitted && !myKeys.has(key) && "・あなたは行けない日"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <b className="text-xl text-primary">{voterIds.length}</b>
                      <span className="text-xs text-ink-muted">票</span>
                    </span>
                  </button>
                  {isCreator && !isDecided && (
                    <button
                      type="button"
                      onClick={() => onDecide(date, part)}
                      className="my-2 mr-2 inline-flex w-16 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-primary px-1.5 text-center text-xs leading-tight font-bold text-primary transition-colors hover:bg-ground focus-visible:outline-2 focus-visible:outline-primary">
                      この日に確定
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {options.length > FOLD_AFTER && (
            <p className="text-xs text-ink-muted">候補は全部で{options.length}件です。枠の中をスクロールすると、ほかの候補も見られます。</p>
          )}
        </>
      )}
    </section>
  );
}

// 「12/12(土) 夜」のように、決まった日程を出す（日程ページの上でも使う）
export function DecidedLabel({ event, decided }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-lg font-black">
      {formatShortDate(decided.date)}
      {event.askTimeOfDay && decided.part && (
        <>
          <SlotChip slot={decided.part} timeOfDay size="sm" />
          {PART_LABELS[decided.part]}
        </>
      )}
    </span>
  );
}
