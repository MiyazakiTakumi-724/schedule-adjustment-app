"use client";
import { useState } from "react";
import SlotChip from "@/components/SlotChip";
import { dayKind, eachDay, holidayName, parseDate } from "@/lib/dates";
import { countAvailable, isAllAvailable, partsOf, slotOn } from "@/lib/schedule";

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];
const KIND_TEXT = { holiday: "text-slot-day", saturday: "text-slot-night", weekday: "text-ink" };
const PART_LABELS = { day: "昼", night: "夜" };

// みんなの行ける日の表。日付を横に並べ、行は提出したメンバー、いちばん下は行ける人数。
// 期間が長いときは横に流して見る。名前の列は横に流しても動かない
export default function EveryoneTable({ event, members, meId, decided }) {
  const [hideEmpty, setHideEmpty] = useState(false);
  const submitted = members.filter((m) => m.submitted);
  const waiting = members.filter((m) => !m.submitted);
  const parts = partsOf(event);
  const dates = eachDay(event.rangeStart, event.rangeEnd).filter((date) => !hideEmpty || countAvailable(members, date, null) > 0);
  const best = new Map(dates.map((date) => [date, parts.filter((part) => isAllAvailable(members, date, part))]));
  const colBg = (date) => (best.get(date).length > 0 ? "bg-line-soft/70" : "");

  return (
    <section aria-labelledby="everyone" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 id="everyone" className="text-lg font-black">
          みんなの行ける日
        </h2>
        {submitted.length > 0 && (
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm text-ink-sub">
            <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} className="size-4 accent-primary" />
            行ける人がいない日を隠す
          </label>
        )}
      </div>
      {waiting.length > 0 && (
        <p className="rounded-xl bg-paper px-4.5 py-3 text-sm text-ink-sub">
          まだ提出していない人：<b className="text-ink">{waiting.map((m) => m.name).join("、")}</b>
        </p>
      )}

      {submitted.length === 0 ? (
        <p className="rounded-xl bg-paper px-4.5 py-6 text-center text-sm text-ink-muted">提出した人の行ける日が、ここに並びます。</p>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-paper">
          <table className="border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-24 bg-paper px-3 py-2 text-left text-xs font-bold text-ink-muted">メンバー</th>
                {dates.map((date) => {
                  const isDecided = decided?.date === date;
                  return (
                    <th
                      key={date}
                      title={holidayName(date) ?? undefined}
                      className={`min-w-11 px-1 py-2 text-center text-xs leading-tight font-bold ${KIND_TEXT[dayKind(date)]} ${colBg(date)}`}>
                      {best.get(date).length > 0 && (
                        <span aria-label="全員行ける" className="block text-primary">
                          ★
                        </span>
                      )}
                      <span className="block text-sm">
                        {Number(date.slice(5, 7))}/{Number(date.slice(8))}
                      </span>
                      {WEEKDAY_LABELS[parseDate(date).getUTCDay()]}
                      {isDecided && <span className="mt-0.5 block rounded-full bg-primary px-1 text-[10px] text-white">決定</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {submitted.map((m) => (
                <tr key={m.id}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 max-w-32 border-t border-ground bg-paper px-3 py-1.5 text-left text-sm leading-tight font-bold wrap-anywhere">
                    {m.name}
                    {m.id === meId && <span className="block text-[11px] font-medium text-primary">あなた</span>}
                  </th>
                  {dates.map((date) => {
                    const slot = slotOn(m, date);
                    return (
                      <td key={date} className={`border-t border-ground py-1.5 text-center ${colBg(date)}`}>
                        {slot ? (
                          <SlotChip slot={slot} timeOfDay={event.askTimeOfDay} size="sm" />
                        ) : (
                          <span role="img" aria-label="行けない" className="text-line-dashed">
                            ・
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {parts.map((part, index) => (
                <tr key={part ?? "all"}>
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 bg-paper px-3 py-1.5 text-left text-xs font-bold text-ink-sub ${index === 0 ? "border-t-2 border-line-soft" : ""}`}>
                    {part ? `${PART_LABELS[part]}に行ける` : "行ける人数"}
                  </th>
                  {dates.map((date) => {
                    const count = countAvailable(members, date, part);
                    const all = best.get(date).includes(part);
                    return (
                      <td
                        key={date}
                        className={`py-1.5 text-center ${index === 0 ? "border-t-2 border-line-soft" : ""} ${colBg(date)} ${
                          all ? "font-black text-primary" : count > 0 ? "font-bold text-ink" : "text-ink-faint"
                        }`}>
                        {count}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {submitted.length >= 2 && <p className="text-xs text-ink-muted">★ は、提出した人が全員行ける日です。</p>}
    </section>
  );
}
