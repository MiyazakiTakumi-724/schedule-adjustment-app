"use client";
import { useState } from "react";
import SlotChip from "@/components/SlotChip";
import { DAY_KIND_TEXT } from "@/components/ui";
import { dayKind, eachDay, holidayName, parseDate, WEEKDAYS } from "@/lib/dates";
import { covers, PART_LABELS, partsOf } from "@/lib/schedule";

// みんなの行ける日の表。日付を横に並べ、行は提出したメンバー、いちばん下は行ける人数。
// 期間が長いときは横に流して見る。名前の列は横に流しても動かない
export default function EveryoneTable({ event, members, meId, decided, isCreator = false, onManageMembers }) {
  const [hideEmpty, setHideEmpty] = useState(false);
  const submitted = members.filter((m) => m.submitted);
  const waiting = members.filter((m) => !m.submitted);
  const hasOthers = members.some((m) => m.id !== meId);
  const parts = partsOf(event);

  const slotsByMember = new Map(submitted.map((m) => [m.id, new Map(m.availability.map((a) => [a.date, a.slot]))]));
  const countsByDate = new Map();
  for (const date of eachDay(event.rangeStart, event.rangeEnd)) {
    let anyCount = 0;
    const partCounts = Object.fromEntries(parts.map((p) => [p ?? "all", 0]));
    for (const m of submitted) {
      const slot = slotsByMember.get(m.id).get(date) ?? null;
      if (!slot) continue;
      anyCount += 1;
      for (const p of parts) {
        if (covers(slot, p)) partCounts[p ?? "all"] += 1;
      }
    }
    if (!hideEmpty || anyCount > 0) countsByDate.set(date, partCounts);
  }

  const dates = [...countsByDate.keys()];
  const best = new Map(
    dates.map((date) => {
      const partCounts = countsByDate.get(date);
      return [date, submitted.length >= 2 ? parts.filter((part) => partCounts[part ?? "all"] === submitted.length) : []];
    })
  );
  const hasAnyBest = [...best.values()].some((list) => list.length > 0);
  const colBg = (date) => (best.get(date).length > 0 ? "bg-line-soft/70" : "");
  const stickyEdge = "sticky left-0 z-10 bg-paper shadow-[inset_-1px_0_0_var(--color-line-soft)]";

  return (
    <section aria-labelledby="everyone" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 id="everyone" className="text-lg font-black">
          みんなの行ける日
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {submitted.length > 0 && (
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm text-ink-sub">
              <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} className="size-4 accent-primary" />
              行ける人がいない日を隠す
            </label>
          )}
          {isCreator && hasOthers && (
            <button
              type="button"
              onClick={onManageMembers}
              className="inline-flex min-h-9 items-center text-xs font-bold text-primary transition-colors hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-primary">
              メンバーを整理
            </button>
          )}
        </div>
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
                <th className={`${stickyEdge} min-w-24 px-3 py-2 text-left align-middle text-xs font-bold text-ink-muted`}>メンバー</th>
                {dates.map((date) => {
                  const isDecided = decided?.date === date;
                  const isAll = best.get(date).length > 0;
                  return (
                    <th
                      key={date}
                      title={holidayName(date) ?? undefined}
                      className={`min-w-11 px-1 py-2 text-center align-top text-xs leading-tight font-bold ${DAY_KIND_TEXT[dayKind(date)]} ${colBg(date)}`}>
                      {hasAnyBest && (
                        <span
                          role={isAll ? "img" : undefined}
                          aria-label={isAll ? "全員行ける" : undefined}
                          aria-hidden={!isAll || undefined}
                          className="block h-4 text-primary">
                          {isAll ? "★" : ""}
                        </span>
                      )}
                      <span className="block text-sm">
                        {Number(date.slice(5, 7))}/{Number(date.slice(8))}
                      </span>
                      {WEEKDAYS[parseDate(date).getUTCDay()]}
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
                    className={`${stickyEdge} max-w-32 border-t border-ground px-3 py-1.5 text-left text-sm leading-tight font-bold wrap-anywhere`}>
                    {m.name}
                    {m.id === meId && <span className="block text-[11px] font-medium text-primary">あなた</span>}
                  </th>
                  {dates.map((date) => {
                    const slot = slotsByMember.get(m.id).get(date) ?? null;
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
                    className={`${stickyEdge} px-3 py-1.5 text-left text-xs font-bold text-ink-sub ${index === 0 ? "border-t-2 border-line-soft" : ""}`}>
                    {part ? `${PART_LABELS[part]}に行ける` : "行ける人数"}
                  </th>
                  {dates.map((date) => {
                    const count = countsByDate.get(date)[part ?? "all"];
                    const all = best.get(date).includes(part);
                    return (
                      <td
                        key={date}
                        className={`py-1.5 text-center ${index === 0 ? "border-t-2 border-line-soft" : ""} ${colBg(date)} ${
                          all ? "font-black text-primary" : count > 0 ? "font-bold text-ink" : "text-ink-muted"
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
