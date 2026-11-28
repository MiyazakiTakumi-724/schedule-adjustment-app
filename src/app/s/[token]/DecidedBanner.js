import SlotChip from "@/components/SlotChip";
import { dayKind, holidayName, parseDate } from "@/lib/dates";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
// 曜日の色は、カレンダーと同じく土曜は青・日曜祝日は赤の字
const KIND_TEXT = { holiday: "text-slot-day", saturday: "text-slot-night", weekday: "text-ink-sub" };
const PART_TEXT = { day: "昼", night: "夜" };

// 日程が決まったときに、日程ページのいちばん上に出すカード。
// 左に卓上カレンダーの1枚（月・日・曜日）、右に「日程が決まりました」と日付・時間帯
export default function DecidedBanner({ event, decided }) {
  const date = parseDate(decided.date);
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const weekday = WEEKDAYS[date.getUTCDay()];
  const holiday = holidayName(decided.date);
  const part = event.askTimeOfDay ? decided.part : null;

  return (
    <section
      aria-label={`日程が決まりました：${month}月${day}日（${weekday}）${part ? `の${PART_TEXT[part]}` : ""}`}
      className="flex items-center gap-4 self-stretch rounded-2xl border-[1.5px] border-line-soft bg-paper px-4 py-3.5 shadow-[0_14px_28px_-22px_rgb(16_55_43/0.5)] sm:self-start sm:pr-8">
      {/* 卓上カレンダーの1枚 */}
      <div aria-hidden="true" className="w-15 shrink-0 overflow-hidden rounded-xl border-2 border-primary bg-paper text-center">
        <div className="bg-primary py-0.5 text-[11px] font-bold text-white">{month}月</div>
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
          <span className="heading text-[22px] leading-tight">
            {month}月{day}日（{weekday}）
          </span>
          {part && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ground py-0.5 pr-2.5 pl-1 text-sm font-bold">
              <SlotChip slot={part} timeOfDay size="sm" />
              {PART_TEXT[part]}
            </span>
          )}
        </p>
        {holiday && <p className="text-xs text-ink-muted">{holiday}</p>}
      </div>
    </section>
  );
}
