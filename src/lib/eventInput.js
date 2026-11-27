import { daysBetween, isValidDate } from "./dates";
import { isWithinLength, LIMITS } from "./limits";
import { MAX_RANGE_DAYS } from "./schedule";

// 「日程を作る」フォームの値を確かめる。today は日本時間の今日（"YYYY-MM-DD"）
export function parseEventForm(formData, today) {
  const title = formData.get("title")?.toString().trim() ?? "";
  const rangeStart = formData.get("rangeStart")?.toString() ?? "";
  const rangeEnd = formData.get("rangeEnd")?.toString() ?? "";
  const askTimeOfDay = formData.get("askTimeOfDay") === "on";

  if (!title) return { error: "タイトルを入力してください" };
  if (!isWithinLength(title, LIMITS.title)) return { error: `タイトルは${LIMITS.title}文字以内で入力してください` };
  if (!isValidDate(rangeStart) || !isValidDate(rangeEnd)) return { error: "期間の開始日と終了日を入力してください" };
  if (daysBetween(today, rangeStart) < 0) return { error: "開始日は今日以降にしてください" };
  if (daysBetween(rangeStart, rangeEnd) < 0) return { error: "終了日は開始日以降にしてください" };
  if (daysBetween(rangeStart, rangeEnd) + 1 > MAX_RANGE_DAYS) return { error: `期間は3か月（${MAX_RANGE_DAYS}日）以内にしてください` };

  return { data: { title, rangeStart, rangeEnd, askTimeOfDay } };
}

// ニックネームを確かめる（問題なければ null）
export function checkNickname(nickname) {
  if (!nickname) return { error: "ニックネームを入力してください" };
  if (!isWithinLength(nickname, LIMITS.nickname)) return { error: `ニックネームは${LIMITS.nickname}文字以内で入力してください` };
  return null;
}
