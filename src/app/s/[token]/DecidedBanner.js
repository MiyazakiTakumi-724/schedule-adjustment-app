import SlotChip from "@/components/SlotChip";
import { DAY_KIND_TEXT } from "@/components/ui";
import { dayKind, holidayName, parseDate, WEEKDAYS } from "@/lib/dates";
import { PART_LABELS } from "@/lib/schedule";

// 曜日の色は、カレンダーと同じく土曜は青・日曜祝日は赤の字
const KIND_TEXT = { ...DAY_KIND_TEXT, weekday: "text-ink-sub" };

// 日程が決まったときに、日程ページのいちばん上に出すカード。
// 左に卓上カレンダーの1枚（月・日・曜日）、右に「日程が決まりました」と日付・時間帯
export default function DecidedBanner({ event, decided }) {
  const date = parseDate(decided.date);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const weekday = WEEKDAYS[date.getUTCDay()];
  const holiday = holidayName(decided.date);
  const part = event.askTimeOfDay ? decided.part : null;
  const showYear = event.rangeStart.slice(0, 4) !== event.rangeEnd.slice(0, 4);
  const dateLabel = `${showYear ? `${year}年` : ""}${month}月${day}日（${weekday}）`;

  return (
    <section
      aria-label={`日程が決まりました：${dateLabel}${part ? `の${PART_LABELS[part]}` : ""}`}
      className="flex items-center gap-4 self-stretch rounded-2xl border-[1.5px] border-line-soft bg-paper px-4 py-3.5 shadow-[0_14px_28px_-22px_rgb(16_55_43/0.5)] sm:self-start sm:pr-8">
      {/* 卓上カレンダーの1枚 */}
      <div aria-hidden="true" className="w-15 shrink-0 overflow-hidden rounded-xl border-2 border-primary bg-paper text-center">
        <div className="bg-primary py-0.5 text-[11px] font-bold text-white">
          {showYear ? `${year}/` : ""}
          {month}月
        </div>
        <div className="heading pt-1 text-[28px] leading-none text-ink">{day}</div>
        <div className={`pt-0.5 pb-1 text-[11px] font-bold ${KIND_TEXT[dayKind(decided.date)]}`}>{weekday}</div>
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
          <span aria-hidden="true" className="grid size-4 place-items-center rounded-full bg-primary text-[10px] text-white">
            ✓
          </span>
          日程が決まりました
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="heading text-[22px] leading-tight">{dateLabel}</span>
          {part && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ground py-0.5 pr-2.5 pl-1 text-sm font-bold">
              <SlotChip slot={part} timeOfDay size="sm" />
              {PART_LABELS[part]}
            </span>
          )}
        </p>
        {holiday && <p className="text-xs text-ink-muted">{holiday}</p>}
      </div>
    </section>
  );
}
