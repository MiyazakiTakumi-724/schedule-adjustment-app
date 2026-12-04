"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { todayInJapan } from "@/lib/dates";
import { checkNickname } from "@/lib/eventInput";
import { EVENT_NOT_FOUND, loadEventById, loadEventByToken, serializableTx } from "@/lib/events";
import { generateGuestCode, hashGuestCode, normalizeGuestCode } from "@/lib/guestCode";
import {
  clearCreatorCookie,
  clearMemberCookie,
  getMember,
  isCreatorBrowser,
  isRateLimited,
  issueCode,
  readMemberCode,
  recordRateLimit,
  setMemberCookie,
} from "@/lib/memberSession";
import { inRange, isExpired, isSlotInEvent, isVoteValid, MAX_MEMBERS, schedulePhase, SLOTS } from "@/lib/schedule";

// ニックネームを入れて日程に参加する。参加したら、復帰用コードを見せる（?joined=1）。
// （Cookie を保存すると画面が描き直されるので、コードは戻り値ではなく、移動先で Cookie から読んで見せる）
export async function joinEvent(token, prevState, formData) {
  const nickname = formData.get("nickname")?.toString().trim() ?? "";
  const nicknameError = checkNickname(nickname);
  if (nicknameError) return nicknameError;

  const today = todayInJapan();
  const event = await loadEventByToken(token, today);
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

  const creatorBrowser = await isCreatorBrowser(event);
  const outcome = await serializableTx(async (tx) => {
    const current = await tx.event.findUnique({ where: { token }, include: { members: true } });
    if (!current || isExpired(current, today)) return EVENT_NOT_FOUND;
    if (current.members.length >= MAX_MEMBERS) {
      return { error: `この日程は${MAX_MEMBERS}人まで参加できます。これ以上は参加できません` };
    }
    // 日程を作ったブラウザから参加した人が作成者（作成者は1人だけ）
    const isCreator = !current.members.some((m) => m.isCreator) && creatorBrowser;

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateGuestCode();
      try {
        await tx.member.create({
          data: { eventId: current.id, name: nickname, guestCodeHash: hashGuestCode(normalizeGuestCode(code)), isCreator },
        });
        return { ok: true, code, isCreator };
      } catch (error) {
        if (error?.code !== "P2002") throw error;
      }
    }
    throw new Error("復帰用コードを発行できませんでした");
  });

  if (outcome.error) return outcome;
  await recordRateLimit("join");
  await setMemberCookie(event.id, outcome.code);
  if (outcome.isCreator) await clearCreatorCookie(event.id);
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

// その日程で付けられるもの（時間帯を聞かない日程は "both"＝行ける だけ）
const isAllowedSlot = (event, slot) => (event.askTimeOfDay ? SLOTS.includes(slot) : slot === "both");

async function whileUnsubmitted(memberId, writeFn) {
  return serializableTx(async (tx) => {
    const current = await tx.member.findUnique({ where: { id: memberId } });
    if (!current) return NOT_MEMBER;
    if (current.submitted) return SUBMITTED;
    await writeFn(tx);
    return { ok: true };
  });
}

// 自分の行ける日を1日分付ける・付け替える（slot が null なら外す）。提出するまでは何度でも変えられる
export async function setAvailability(eventId, date, slot) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  if (me.submitted) return SUBMITTED;
  if (!inRange(event, date) || (slot !== null && !isAllowedSlot(event, slot))) return INVALID_INPUT;

  const res = await whileUnsubmitted(me.id, (tx) =>
    slot === null
      ? tx.availability.deleteMany({ where: { memberId: me.id, date } })
      : tx.availability.upsert({
          where: { memberId_date: { memberId: me.id, date } },
          create: { memberId: me.id, date, slot },
          update: { slot },
        })
  );
  if (res.error) return res;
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
  const res = await whileUnsubmitted(me.id, async (tx) => {
    await tx.availability.deleteMany({ where: { memberId: me.id } });
    if (byDate.size > 0) {
      await tx.availability.createMany({ data: [...byDate].map(([date, slot]) => ({ memberId: me.id, date, slot })) });
    }
  });
  if (res.error) return res;
  refresh(event);
  return { ok: true };
}

// 行ける日を提出する。投票していた候補が、今の行ける日と合わなくなっていたら票を消す
export async function submitAvailability(eventId) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };

  const res = await serializableTx(async (tx) => {
    const current = await tx.member.findUnique({ where: { id: me.id }, include: { availability: true } });
    if (!current) return NOT_MEMBER;
    const voteStillFits =
      current.voteDate && isVoteValid(event, { ...current, submitted: true }, current.voteDate, current.voteSlot ?? null);
    await tx.member.update({
      where: { id: me.id },
      data: voteStillFits ? { submitted: true } : { submitted: true, voteDate: null, voteSlot: null },
    });
    return { ok: true };
  });
  if (res.error) return res;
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
  const votePart = part ?? null;

  const res = await serializableTx(async (tx) => {
    const currentEvent = await tx.event.findUnique({
      where: { id: event.id },
      include: { members: { include: { availability: true }, orderBy: { createdAt: "asc" } } },
    });
    const currentMe = currentEvent?.members.find((m) => m.id === me.id);
    if (!currentMe) return NOT_MEMBER;
    if (schedulePhase(currentEvent.members) !== "voting") return { error: "全員が提出すると投票できます" };
    if (!isVoteValid(currentEvent, currentMe, date, votePart)) {
      return { error: "自分が行ける日（時間帯）の中から選んでください" };
    }
    await tx.member.update({ where: { id: me.id }, data: { voteDate: date, voteSlot: votePart } });
    return { ok: true };
  });
  if (res.error) return res;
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

// 未提出・重複しているメンバーを外す（作成者だけ。自分自身は下の「このプロジェクトから抜ける」を使う）
export async function removeMember(eventId, targetMemberId) {
  const { me, event, error } = await requireMe(eventId);
  if (error) return { error };
  if (!me.isCreator) return { error: "メンバーを外せるのは作成者だけです" };
  if (typeof targetMemberId !== "string" || !targetMemberId) return INVALID_INPUT;
  if (targetMemberId === me.id) return { error: "自分自身は「このプロジェクトから抜ける」から抜けてください" };

  const deleted = await prisma.member.deleteMany({ where: { id: targetMemberId, eventId: event.id } });
  if (deleted.count === 0) return { error: "メンバーが見つかりません。ページを読み込み直してください" };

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

// 自分の今の復帰用コードを読む（古いコードを無効化せずに確認する）
export async function getMyRecoveryCode(eventId) {
  const { event, error } = await requireMe(eventId);
  if (error) return { error };
  const code = await readMemberCode(event.id);
  if (!code) return NOT_MEMBER;
  return { ok: true, code };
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
  await prisma.member.deleteMany({ where: { id: me.id } });
  await clearMemberCookie(event.id);
  if (me.isCreator) await clearCreatorCookie(event.id);
  refresh(event);
  redirect(`/s/${event.token}`);
}
