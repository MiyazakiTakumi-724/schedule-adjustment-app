import { SLOT_LABELS } from "@/lib/schedule";

// 行ける日に付けた印。昼＝赤・夜＝青・両方＝緑の塗りに白い字（色が見分けにくい人にも字で分かるように）。
// 時間帯を聞かない日程では、緑の「○」
const COLORS = { day: "bg-slot-day", night: "bg-slot-night", both: "bg-slot-both" };
const NAMES = { day: "昼", night: "夜", both: "両方" };
const SIZES = { xs: "size-4 text-[10px]", sm: "size-5 text-[11px]", md: "size-7 text-[13px]" };

export default function SlotChip({ slot, timeOfDay, size = "md" }) {
  const label = timeOfDay ? SLOT_LABELS[slot] : "○";
  const name = timeOfDay ? NAMES[slot] : "行ける";
  return (
    <span
      role="img"
      aria-label={name}
      className={`inline-grid shrink-0 place-items-center rounded-full font-black leading-none text-white ${SIZES[size]} ${
        timeOfDay ? COLORS[slot] : COLORS.both
      }`}>
      {label}
    </span>
  );
}
