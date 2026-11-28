import SlotChip from "@/components/SlotChip";
import { daysBetween, formatDateRange } from "@/lib/dates";
import { DecidedLabel } from "./VoteSection";

// 日程の概要：タイトル・期間・提出の状況、時間帯を聞く日程なら色の見本
export default function EventSummary({ event, members, decided }) {
  const submitted = members.filter((m) => m.submitted).length;
  const days = daysBetween(event.rangeStart, event.rangeEnd) + 1;

  return (
    <div className="flex flex-col gap-2.5">
      <h1 className="heading wrap-break-word text-[clamp(26px,5vw,36px)] leading-snug">{event.title}</h1>
      {decided && (
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 self-start rounded-xl bg-primary px-4 py-2.5 text-white [&_span]:text-white">
          <span className="text-sm font-bold">日程が決まりました</span>
          <DecidedLabel event={event} decided={decided} />
        </p>
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-sub">
        <span>
          {formatDateRange(event.rangeStart, event.rangeEnd)}（{days}日間）
        </span>
        <span>
          {members.length === 0 ? (
            "まだ誰も参加していません"
          ) : (
            <>
              {members.length}人中 <b className="text-ink">{submitted}人</b>が提出
            </>
          )}
        </span>
      </p>
      {event.askTimeOfDay && (
        <ul aria-label="色の見本" className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-sub">
          {[
            ["day", "昼に行ける"],
            ["night", "夜に行ける"],
            ["both", "昼も夜も行ける"],
          ].map(([slot, text]) => (
            <li key={slot} className="inline-flex items-center gap-1.5">
              <SlotChip slot={slot} timeOfDay size="sm" />
              {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
