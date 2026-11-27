"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { todayInJapan } from "@/lib/dates";
import { checkNickname } from "@/lib/eventInput";
import { EVENT_NOT_FOUND, loadEventByToken } from "@/lib/events";
import { generateGuestCode, hashGuestCode, normalizeGuestCode } from "@/lib/guestCode";
import { isRateLimited, recordRateLimit, setMemberCookie } from "@/lib/memberSession";
import { MAX_MEMBERS } from "@/lib/schedule";

// ニックネームを入れて日程に参加する。参加したら、復帰用コードを見せる（?joined=1）。
// （Cookie を保存すると画面が描き直されるので、コードは戻り値ではなく、移動先で Cookie から読んで見せる）
export async function joinEvent(token, prevState, formData) {
  const nickname = formData.get("nickname")?.toString().trim() ?? "";
  const nicknameError = checkNickname(nickname);
  if (nicknameError) return nicknameError;

  const event = await loadEventByToken(token, todayInJapan());
  if (!event) return EVENT_NOT_FOUND;
  if (event.members.length >= MAX_MEMBERS) {
    return { error: `この日程は${MAX_MEMBERS}人まで参加できます。これ以上は参加できません` };
  }

  if (await isRateLimited("join")) {
    return { error: "短い時間に何度も参加したため、しばらく参加できません。1時間ほど待ってからお試しください" };
  }
  await recordRateLimit("join");

  // コードは約50ビットなので重なることはまずない（重なったら DB の一意制約でエラーになり、もう一度参加してもらう）
  const code = generateGuestCode();
  await prisma.member.create({
    data: { eventId: event.id, name: nickname, guestCodeHash: hashGuestCode(normalizeGuestCode(code)) },
  });
  await setMemberCookie(event.id, code);
  redirect(`/s/${event.token}?joined=1`);
}
