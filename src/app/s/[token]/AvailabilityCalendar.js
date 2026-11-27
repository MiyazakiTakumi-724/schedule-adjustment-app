"use client";
import { useState } from "react";
import SlotChip from "@/components/SlotChip";
import { addDays, dayKind, eachDay, formatShortDate, holidayName, parseDate } from "@/lib/dates";
import { slotOn } from "@/lib/schedule";

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];
// 曜日の色は「字」だけに付ける（昼・夜の「塗り」とは形で見分けられるように）
const KIND_TEXT = { holiday: "text-slot-day", saturday: "text-slot-night", weekday: "text-ink" };
const BRUSHES = [
  { slot: "day", label: "昼" },
  { slot: "night", label: "夜" },
  { slot: "both", label: "両方" },
];
const SLOT_NAMES = { day: "昼", night: "夜", both: "両方" };

// 自分の行ける日を付けるカレンダー。
// 時間帯を聞く日程では、先に「昼／夜／両方」を選んでから日付を押す（同じものを押すと外れ、違うものなら付け替わる）
export default function AvailabilityCalendar({ event, availability, locked, onSet, onReplace }) {
  const [brush, setBrush] = useState("both");
  const slot = event.askTimeOfDay ? brush : "both";
  const me = { availability };

  const press = (date) => {
    const current = slotOn(me, date);
    onSet(date, current === slot ? null : slot);
  };

  const dates = eachDay(event.rangeStart, event.rangeEnd);
  const quick = [
    { label: "全部", dates },
    { label: "土日祝だけ", dates: dates.filter((date) => dayKind(date) !== "weekday") },
    { label: "全部外す", dates: [] },
  ];

  return (
    <div className="flex flex-col gap-3">
      {event.askTimeOfDay && !locked && (
        <div role="group" aria-label="付けるもの" className="grid grid-cols-3 gap-1.5 rounded-xl bg-paper p-1.5">
          {BRUSHES.map((b) => (
            <button
              key={b.slot}
              type="button"
              aria-pressed={brush === b.slot}
              onClick={() => setBrush(b.slot)}
              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                brush === b.slot ? "bg-ground text-ink ring-2 ring-primary" : "text-ink-muted hover:bg-ground/60"
              }`}>
              <SlotChip slot={b.slot} timeOfDay size="sm" />
              {b.label}
            </button>
          ))}
        </div>
      )}
      {!locked && (
        <div role="group" aria-label="まとめて選ぶ" className="grid grid-cols-3 gap-2">
          {quick.map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => onReplace(option.dates.map((date) => ({ date, slot })))}
              className="inline-flex min-h-10 items-center justify-center rounded-full border-[1.5px] border-line-dashed bg-paper px-2 text-sm font-bold text-ink transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
              {option.label}
            </button>
          ))}
        </div>
      )}
      <MonthCalendars event={event} me={me} locked={locked} onPress={press} />
    </div>
  );
}

// 期間を月ごとのカレンダーにする。期間の外の日は押せない
function MonthCalendars({ event, me, locked, onPress }) {
  const months = [];
  // 1日から32日進めると必ず翌月に入るので、その月の1日を次の月とする
  for (let first = `${event.rangeStart.slice(0, 7)}-01`; first <= event.rangeEnd; first = `${addDays(first, 32).slice(0, 7)}-01`) {
    months.push(first);
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {months.map((first) => {
        const start = parseDate(first);
        const lastDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
        const dates = Array.from({ length: lastDay }, (_, index) => addDays(first, index));
        const inRange = (date) => date >= event.rangeStart && date <= event.rangeEnd;
        const holidays = dates.filter((date) => inRange(date) && holidayName(date));
        return (
          <div key={first} className="rounded-xl bg-paper p-3">
            <p className="mb-2 px-1 font-bold">
              {start.getUTCFullYear()}年{start.getUTCMonth() + 1}月
            </p>
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_LABELS.map((label, index) => (
                <span
                  key={label}
                  className={`pb-1 text-xs font-bold ${index === 0 ? "text-slot-day" : index === 6 ? "text-slot-night" : "text-ink-muted"}`}>
                  {label}
                </span>
              ))}
              {Array.from({ length: start.getUTCDay() }, (_, index) => (
                <span key={`blank-${index}`} />
              ))}
              {dates.map((date) => {
                if (!inRange(date)) {
                  return (
                    <span key={date} className="grid aspect-square place-items-center text-sm text-line-dashed">
                      {Number(date.slice(8))}
                    </span>
                  );
                }
                const slot = slotOn(me, date);
                const holiday = holidayName(date);
                return (
                  <button
                    key={date}
                    type="button"
                    aria-pressed={Boolean(slot)}
                    aria-label={`${formatShortDate(date)}${holiday ? ` ${holiday}` : ""}${
                      slot ? `（${event.askTimeOfDay ? SLOT_NAMES[slot] : "行ける"}）` : ""
                    }`}
                    title={holiday ?? undefined}
                    disabled={locked}
                    onClick={() => onPress(date)}
                    className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg text-sm leading-none font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default ${
                      slot ? "bg-line-soft" : "bg-ground/70 enabled:hover:bg-line-soft"
                    } ${KIND_TEXT[dayKind(date)]} ${locked && !slot ? "opacity-60" : ""}`}>
                    {Number(date.slice(8))}
                    {slot && <SlotChip slot={slot} timeOfDay={event.askTimeOfDay} size="xs" />}
                  </button>
                );
              })}
            </div>
            {holidays.length > 0 && (
              <p className="mt-2 px-1 text-xs leading-relaxed text-ink-muted">
                {holidays.map((date) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))} ${holidayName(date)}`).join("・")}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
