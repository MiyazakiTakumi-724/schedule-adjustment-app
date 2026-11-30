import { randomBytes } from "node:crypto";
import { prisma } from "./prisma";
import { isExpired } from "./schedule";

export const EVENT_NOT_FOUND = { error: "この日程は見つかりません。期限が過ぎて消えたか、リンクが間違っています" };

// 日程ページの URL（/s/〇〇）の鍵。暗号用の乱数で作るので、推測して開くことはできない（144ビット）
export function newEventToken() {
  return randomBytes(18).toString("base64url");
}

// メンバーと行ける日をいっしょに読む（メンバーは参加した順）
const WITH_MEMBERS = { members: { include: { availability: true }, orderBy: { createdAt: "asc" } } };

const unlessExpired = (event, today) => (event && !isExpired(event, today) ? event : null);

// URL の鍵から日程を読む。期限切れ（期間が終わって30日たった）なら null
export async function loadEventByToken(token, today) {
  if (typeof token !== "string" || !token) return null;
  return unlessExpired(await prisma.event.findUnique({ where: { token }, include: WITH_MEMBERS }), today);
}

// ID から日程を読む（本人の操作で使う）。期限切れなら null
export async function loadEventById(eventId, today) {
  if (typeof eventId !== "string" || !eventId) return null;
  return unlessExpired(await prisma.event.findUnique({ where: { id: eventId }, include: WITH_MEMBERS }), today);
}

// 競合で書き直しが必要なエラー（P2034）のときはやり直し、直列化されたトランザクションを実行する
export async function serializableTx(fn) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(fn, { isolationLevel: "Serializable" });
    } catch (error) {
      if (error?.code !== "P2034" || attempt === 2) throw error;
    }
  }
}
