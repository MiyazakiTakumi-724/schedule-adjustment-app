"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { daysBetween, isValidDate, todayInJapan } from "@/lib/dates";
import { checkNickname } from "@/lib/eventInput";
import { EVENT_NOT_FOUND, loadEventById, loadEventByToken } from "@/lib/events";
import { generateGuestCode, hashGuestCode, normalizeGuestCode } from "@/lib/guestCode";
import {
  clearMemberCookie,
  getMember,
  isCreatorBrowser,
  isRateLimited,
  issueCode,
  recordRateLimit,
  setMemberCookie,
} from "@/lib/memberSession";
import { isSlotInEvent, isVoteValid, MAX_MEMBERS, schedulePhase, SLOTS } from "@/lib/schedule";

// ニックネームを入れて日程に参加する。参加したら、復帰用コードを見せる（?joined=1）。
// （Cookie を保存すると画面が描き直されるので、コードは戻り値ではなく、移動先で Cookie から読んで見せる）
export async function joinEvent(token, prevState, formData) {
  const nickname = formData.get("nickname")?.toString().trim() ?? "";
  const nicknameError = checkNickname(nickname);
  if (nicknameError) return nicknameError;

  const event = await loadEventByToken(token, todayInJapan());
  if (!event) return EVENT_NOT_FOUND;
  // このブラウザがもう参加していたら、2人目を作らずにそのまま開く
  // （古いタブや戻るボタンで参加フォームが残っていると、同じ人が2人になり、前のコードも使えなくなるため）
  if (await getMember(event.id)) redirect(`/s/${event.token}`);
  if (event.members.length >= MAX_MEMBERS) {
    return { error: `この日程は${MAX_MEMBERS}人まで参加できます。これ以上は参加できません` };
  }

  if (await isRateLimited("join")) {
    return { error: "短い時間に何度も参加したため、しばらく参加できません。1時間ほど待ってからお試しください" };
  }
  await recordRateLimit("join");

  // コードは約50ビットなので重なることはまずない（重なったら DB の一意制約でエラーになり、もう一度参加してもらう）
  const code = generateGuestCode();
  // 日程を作ったブラウザから参加した人が作成者（作成者は1人だけ）
  const isCreator = !event.members.some((m) => m.isCreator) && (await isCreatorBrowser(event));
  await prisma.member.create({
    data: { eventId: event.id, name: nickname, guestCodeHash: hashGuestCode(normalizeGuestCode(code)), isCreator },
  });
  await setMemberCookie(event.id, code);
  redirect(`/s/${event.token}?joined=1`);
}

// ---- ここから下は、参加している本人の操作。どれも Cookie のコードで「自分」を探し、自分の分だけを変える ----
// （他人のメンバー ID を受け取る処理は作らない。これで「本人しか直せない」を守る）

const NOT_MEMBER = { error: "この日程に参加していません。ページを読み込み直してください" };
const INVALID_INPUT = { error: "入力内容を確認してください" };
const SUBMITTED = { error: "提出済みです。変えるときは「修正する」を押してください" };

// 日程（メンバーと行ける日つき）と、操作している本人を取り出す
async function requireMe(eventId) {
  const event = await loadEventById(eventId, todayInJapan());
  if (!event) return { error: EVENT_NOT_FOUND.error };
  const member = await getMember(eventId);
  const me = member && event.members.find((m) => m.id === member.id);
  if (!me) return { error: NOT_MEMBER.error };
  return { me, event };
}

const refresh = (event) => revalidatePath(`/s/${event.token}`);

const inRange = (event, date) =>
  isValidDate(date) && daysBetween(event.rangeStart, date) >= 0 && daysBetween(date, event.rangeEnd) >= 0;

// その日程で付けられるもの（時間帯を聞かない日程は "both"＝行ける だけ）
const isAllowedSlot = (event, slot) => (event.askTimeOfDay ? SLOTS.includes(slot) : slot === "both");

// 自分の行ける日を1日分付ける・付け替える（slot が null なら外す）。提出するまでは何度でも変えられる
export async function setAvailability(eventId, date, slot) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  if (me.submitted) return SUBMITTED;
  if (!inRange(event, date) || (slot !== null && !isAllowedSlot(event, slot))) return INVALID_INPUT;

  if (slot === null) {
    await prisma.availability.deleteMany({ where: { memberId: me.id, date } });
  } else {
    await prisma.availability.upsert({
      where: { memberId_date: { memberId: me.id, date } },
      create: { memberId: me.id, date, slot },
      update: { slot },
    });
  }
  refresh(event);
  return { ok: true };
}

// 自分の行ける日をまとめて置き換える（「全部」「土日祝だけ」「全部外す」）
export async function replaceAvailability(eventId, entries) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  if (me.submitted) return SUBMITTED;
  if (!Array.isArray(entries) || entries.some((e) => !inRange(event, e?.date) || !isAllowedSlot(event, e?.slot))) {
    return INVALID_INPUT;
  }

  // 同じ日が2回あれば、あとのものを使う
  const byDate = new Map(entries.map((e) => [e.date, e.slot]));
  await prisma.$transaction([
    prisma.availability.deleteMany({ where: { memberId: me.id } }),
    prisma.availability.createMany({ data: [...byDate].map(([date, slot]) => ({ memberId: me.id, date, slot })) }),
  ]);
  refresh(event);
  return { ok: true };
}

// 行ける日を提出する。投票していた候補が、今の行ける日と合わなくなっていたら票を消す
export async function submitAvailability(eventId) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };

  const voteStillFits = me.voteDate && isVoteValid(event, { ...me, submitted: true }, me.voteDate, me.voteSlot ?? null);
  await prisma.member.update({
    where: { id: me.id },
    data: voteStillFits ? { submitted: true } : { submitted: true, voteDate: null, voteSlot: null },
  });
  refresh(event);
  return { ok: true };
}

// 提出を取り消して、行ける日を直せるようにする（修正する）
export async function unsubmitAvailability(eventId) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  await prisma.member.update({ where: { id: me.id }, data: { submitted: false } });
  refresh(event);
  return { ok: true };
}

// 投票する・票を変える（1人1票）。全員が提出している間だけ、自分が行ける日・時間帯の中から選べる
export async function castVote(eventId, date, part) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  if (schedulePhase(event.members) !== "voting") return { error: "全員が提出すると投票できます" };
  const votePart = part ?? null;
  if (!isVoteValid(event, me, date, votePart)) return { error: "自分が行ける日（時間帯）の中から選んでください" };

  await prisma.member.update({ where: { id: me.id }, data: { voteDate: date, voteSlot: votePart } });
  refresh(event);
  return { ok: true };
}

// 投票を取り消す
export async function clearVote(eventId) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  await prisma.member.update({ where: { id: me.id }, data: { voteDate: null, voteSlot: null } });
  refresh(event);
  return { ok: true };
}

const ONLY_CREATOR = { error: "日程を確定できるのは作成者だけです" };

// 日程を確定する・確定した日程を変える（作成者だけ）
export async function decideSchedule(eventId, date, part) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  if (!me.isCreator) return ONLY_CREATOR;
  const decidedSlot = part ?? null;
  if (!isSlotInEvent(event, date, decidedSlot)) return INVALID_INPUT;

  await prisma.event.update({ where: { id: event.id }, data: { decidedDate: date, decidedSlot } });
  refresh(event);
  return { ok: true };
}

// 確定を取り消す（作成者だけ）
export async function clearDecision(eventId) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  if (!me.isCreator) return ONLY_CREATOR;

  await prisma.event.update({ where: { id: event.id }, data: { decidedDate: null, decidedSlot: null } });
  refresh(event);
  return { ok: true };
}

// 自分のニックネームを変える
export async function renameMember(eventId, prevState, formData) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  const nickname = formData.get("nickname")?.toString().trim() ?? "";
  const nicknameError = checkNickname(nickname);
  if (nicknameError) return nicknameError;

  await prisma.member.update({ where: { id: me.id }, data: { name: nickname } });
  refresh(event);
  return { ok: true };
}

// 自分の復帰用コードを発行し直す（前のコードと専用リンクは使えなくなる）。新しいコードは移動先で見せる
export async function reissueCode(eventId) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  const code = await issueCode(me.id);
  await setMemberCookie(event.id, code);
  redirect(`/s/${event.token}?reissued=1`);
}

// この日程から抜ける。自分の行ける日と票も消える
export async function leaveEvent(eventId) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  await prisma.member.delete({ where: { id: me.id } });
  await clearMemberCookie(event.id);
  refresh(event);
  redirect(`/s/${event.token}`);
}
