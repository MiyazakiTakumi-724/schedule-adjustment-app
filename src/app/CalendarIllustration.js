import SlotChip from "@/components/SlotChip";

// トップページの右に置く、カレンダーの絵（飾り）。4人の忘年会で、12/12(土)の夜に決まった例
const MARKS = {
  4: "night",
  5: "both",
  11: "day",
  12: "both",
  18: "night",
  19: "both",
};
const DECIDED_DAY = 12;
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
// 2026年12月は火曜日から始まる
const FIRST_WEEKDAY = 2;

export default function CalendarIllustration() {
  const days = Array.from({ length: 21 }, (_, index) => index + 1);
  return (
    <div
      role="img"
      aria-label="日程調整の例：忘年会。12月のカレンダーに、みんなの行ける日が昼・夜・両方の色で付いていて、12月12日の夜に決まった"
      className="mx-auto w-full max-w-104 -rotate-2 rounded-2xl bg-paper p-5 drop-shadow-[0_24px_28px_rgb(15_118_110/0.18)] sm:p-6">
      <div className="flex items-baseline justify-between gap-3 border-b-2 border-dashed border-line-dashed pb-3.5">
        <span className="font-bold">忘年会</span>
        <span className="text-sm text-ink-sub">4人で調整中</span>
      </div>
      <p className="mt-3.5 heading text-lg">2026年12月</p>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((label, index) => (
          <span
            key={label}
            className={`pb-0.5 text-[11px] font-bold ${index === 0 ? "text-slot-day" : index === 6 ? "text-slot-night" : "text-ink-muted"}`}>
            {label}
          </span>
        ))}
        {Array.from({ length: FIRST_WEEKDAY }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {days.map((day) => {
          const weekday = (FIRST_WEEKDAY + day - 1) % 7;
          const decided = day === DECIDED_DAY;
          return (
            <span
              key={day}
              className={`relative flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg text-[13px] leading-none font-bold ${
                decided ? "bg-primary text-white" : MARKS[day] ? "bg-line-soft" : "bg-ground/70"
              } ${!decided && weekday === 0 ? "text-slot-day" : !decided && weekday === 6 ? "text-slot-night" : ""}`}>
              {day}
              {MARKS[day] && !decided && <SlotChip slot={MARKS[day]} timeOfDay size="xs" />}
              {decided && <span className="text-[10px]">決定</span>}
            </span>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-ground px-4 py-3">
        <span className="text-sm font-bold text-ink-sub">決まった日程</span>
        <span className="inline-flex items-center gap-1.5 heading text-xl">
          12/12(土)
          <SlotChip slot="night" timeOfDay size="sm" />夜
        </span>
      </div>
    </div>
  );
}
