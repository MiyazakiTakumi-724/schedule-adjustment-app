"use client";
import { useState, useTransition } from "react";
import { createEvent } from "./actions";
import { fieldLabelClass, primaryButtonClass, RequiredMark, textFieldClass } from "@/components/ui";
import { addDays, isValidDate } from "@/lib/dates";
import { LIMITS } from "@/lib/limits";
import { submitServerAction } from "@/lib/runServerAction";
import { MAX_RANGE_DAYS } from "@/lib/schedule";

// 日程調整をはじめるフォーム。作れたら、サーバーがそのまま日程ページへ移す。
// （<form action> だとエラーのときに入力が消えるので、送信は自分で行い、入力を残す）
export default function CreateEventForm({ today }) {
  const [error, setError] = useState("");
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [isPending, startTransition] = useTransition();
  const maxEnd = isValidDate(rangeStart) ? addDays(rangeStart, MAX_RANGE_DAYS - 1) : undefined;

  const handleStartChange = (nextStart) => {
    setRangeStart(nextStart);
    if (!isValidDate(nextStart) || !rangeEnd) return;
    const nextMax = addDays(nextStart, MAX_RANGE_DAYS - 1);
    if (rangeEnd < nextStart || rangeEnd > nextMax) setRangeEnd("");
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setError("");
        startTransition(async () => {
          const result = await submitServerAction(() => createEvent(null, formData));
          if (result?.error) setError(result.error);
        });
      }}
      className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="title" className={fieldLabelClass}>
          タイトル
          <RequiredMark />
        </label>
        <input
          id="title"
          name="title"
          required
          maxLength={LIMITS.title}
          placeholder="例：忘年会"
          className={textFieldClass}
        />
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className={`${fieldLabelClass} mb-1.5`}>
          候補の期間
          <RequiredMark />
        </legend>
        {/* スマホでは日付の入力欄が横に2つ並ばないので、縦に並べる */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
          <span className="text-sm text-ink-sub">から</span>
          <input
            name="rangeStart"
            type="date"
            required
            min={today}
            aria-label="開始日"
            value={rangeStart}
            onChange={(event) => handleStartChange(event.target.value)}
            className={textFieldClass}
          />
          <span className="text-sm text-ink-sub">まで</span>
          <input
            name="rangeEnd"
            type="date"
            required
            min={rangeStart || today}
            max={maxEnd}
            aria-label="終了日"
            value={rangeEnd}
            onChange={(event) => setRangeEnd(event.target.value)}
            className={textFieldClass}
          />
        </div>
        <p className="text-xs text-ink-muted">3か月（92日）まで選べます。</p>
      </fieldset>

      <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-ground/60 px-4 py-3.5">
        <input name="askTimeOfDay" type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" />
        <span className="flex flex-col gap-0.5">
          <span className="font-bold">昼・夜も聞く</span>
          <span className="phrase text-sm leading-relaxed text-ink-sub">
            行ける日ごとに、
            <b className="text-slot-day">昼</b>・<b className="text-slot-night">夜</b>・<b className="text-slot-both">両方</b>
            から選んでもらいます。
          </span>
        </span>
      </label>

      {error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={isPending} className={`${primaryButtonClass} min-h-13 text-base`}>
        {isPending ? "準備しています…" : "日程調整をはじめる"}
      </button>
    </form>
  );
}
