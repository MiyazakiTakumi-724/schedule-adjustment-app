export const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5.5 font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border-[1.5px] border-primary bg-paper px-5 font-bold text-primary transition-colors hover:bg-ground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export const textButtonClass =
  "inline-flex min-h-11 items-center px-2.5 text-sm font-bold text-ink-muted transition-colors focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60";

export const textFieldClass =
  "min-h-12 w-full min-w-0 rounded-lg border-[1.5px] border-line-dashed bg-paper px-3.5 text-base text-ink placeholder:text-ink-faint focus:border-primary focus:outline-2 focus:outline-offset-0 focus:outline-primary";

export const fieldLabelClass = "text-sm font-bold text-ink-sub";

// 曜日の色は「字」だけに付ける（昼・夜の「塗り」とは形で見分けられるように）
export const DAY_KIND_TEXT = { holiday: "text-slot-day", saturday: "text-slot-night", weekday: "text-ink" };

// 入力が必須の項目のラベルに付ける印
export function RequiredMark() {
  return <span className="ml-1 text-xs font-bold text-danger">必須</span>;
}
