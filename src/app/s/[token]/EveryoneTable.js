"use client";
import { useState } from "react";
import SlotChip from "@/components/SlotChip";
import { dayKind, eachDay, formatShortDate, holidayName } from "@/lib/dates";
import { countAvailable, isAllAvailable, partsOf, slotOn } from "@/lib/schedule";

const KIND_TEXT = { holiday: "text-slot-day", saturday: "text-slot-night", weekday: "text-ink" };
const PART_LABELS = { day: "昼", night: "夜" };

// みんなの行ける日の表。行が日付、列が提出したメンバー（期間が長くても、スマホで縦に流して読めるように）。
// 日付の列と、いちばん右の人数の列は、横に流しても動かない
export default function EveryoneTable({ event, members, meId }) {
  const [hideEmpty, setHideEmpty] = useState(false);
  const submitted = members.filter((m) => m.submitted);
  const waiting = members.filter((m) => !m.submitted);
  const parts = partsOf(event);
  const dates = eachDay(event.rangeStart, event.rangeEnd).filter((date) => !hideEmpty || countAvailable(members, date, null) > 0);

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
        <div className="max-h-[70dvh] overflow-auto rounded-xl bg-paper">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead className="sticky top-0 z-20 bg-paper">
              <tr>
                <th className="sticky left-0 z-10 bg-paper px-3 py-2 text-left text-xs font-bold text-ink-muted">日付</th>
                {submitted.map((m) => (
                  <th key={m.id} className="max-w-20 min-w-11 px-1 py-2 text-center text-xs leading-tight font-bold wrap-anywhere">
                    {m.name}
                    {m.id === meId && <span className="block text-[10px] font-medium text-primary">あなた</span>}
                  </th>
                ))}
                <th className="sticky right-0 z-10 bg-paper px-2.5 py-2 text-right text-xs font-bold text-ink-muted">行ける</th>
              </tr>
            </thead>
            <tbody>
              {dates.map((date) => {
                const best = parts.filter((part) => isAllAvailable(members, date, part));
                const rowBg = best.length > 0 ? "bg-line-soft" : "bg-paper";
                return (
                  <tr key={date}>
                    <th
                      scope="row"
                      title={holidayName(date) ?? undefined}
                      className={`sticky left-0 z-10 border-t border-ground px-3 py-1.5 text-left font-bold whitespace-nowrap ${rowBg} ${KIND_TEXT[dayKind(date)]}`}>
                      {best.length > 0 && (
                        <span aria-label="全員行ける" className="mr-0.5 text-primary">
                          ★
                        </span>
                      )}
                      {formatShortDate(date)}
                    </th>
                    {submitted.map((m) => {
                      const slot = slotOn(m, date);
                      return (
                        <td key={m.id} className={`border-t border-ground py-1.5 text-center ${best.length > 0 ? "bg-line-soft/60" : ""}`}>
                          {slot ? (
                            <SlotChip slot={slot} timeOfDay={event.askTimeOfDay} size="sm" />
                          ) : (
                            <span aria-label="行けない" className="text-line-dashed">
                              ・
                            </span>
                          )}
                        </td>
                      );
                    })}
                    {/* 昼・夜の人数は縦に並べて、スマホでもメンバーの列が入る幅にする */}
                    <td className={`sticky right-0 z-10 border-t border-ground px-2.5 py-1 text-right leading-tight whitespace-nowrap ${rowBg}`}>
                      {parts.map((part) => {
                        const count = countAvailable(members, date, part);
                        const all = best.includes(part);
                        return (
                          <span
                            key={part ?? "all"}
                            className={`block ${part ? "text-xs" : ""} ${all ? "font-black text-primary" : count > 0 ? "font-bold text-ink" : "text-ink-faint"}`}>
                            {part && PART_LABELS[part]}
                            {count}
                          </span>
                        );
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {submitted.length >= 2 && (
        <p className="text-xs text-ink-muted">★ は、提出した人が全員行ける日です。</p>
      )}
    </section>
  );
}
