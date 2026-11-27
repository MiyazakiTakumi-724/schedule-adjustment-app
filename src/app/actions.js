"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { todayInJapan } from "@/lib/dates";
import { parseEventForm } from "@/lib/eventInput";
import { newEventToken } from "@/lib/events";
import { isRateLimited, recordRateLimit, setMemberCookie, verifyCode } from "@/lib/memberSession";
import { expiryCutoff } from "@/lib/schedule";

// 日程を作る（トップページのフォームから）。作ったら日程ページへ移る
export async function createEvent(prevState, formData) {
  const today = todayInJapan();
  const { data, error } = parseEventForm(formData, today);
  if (error) return { error };

  // だれでも作れるので、同じ端末から短い時間にたくさん作れないようにする
  if (await isRateLimited("create")) {
    return { error: "短い時間にたくさんの日程が作られたため、しばらく作れません。1時間ほど待ってからお試しください" };
  }
  await recordRateLimit("create");

  // 期間が終わって30日たった日程は、ついでに消す（メンバーと行ける日もいっしょに消える）
  await prisma.event.deleteMany({ where: { rangeEnd: { lt: expiryCutoff(today) } } });

  const event = await prisma.event.create({ data: { ...data, token: newEventToken() } });
  redirect(`/s/${event.token}`);
}

// 復帰用コードで戻る（トップページと日程ページのフォームから）
export async function signInWithCode(prevState, formData) {
  const result = await verifyCode(formData.get("code")?.toString());
  if (result.error) return { error: result.error };

  await setMemberCookie(result.eventId, result.code);
  redirect(`/s/${result.token}`);
}
