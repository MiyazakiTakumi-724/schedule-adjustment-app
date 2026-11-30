import { cookies, headers } from "next/headers";
import { prisma } from "./prisma";
import { keyedHash } from "./secretHash";
import {
  creatorCookieName,
  formatGuestCode,
  generateGuestCode,
  hashGuestCode,
  MEMBER_COOKIE_OPTIONS,
  memberCookieName,
  normalizeGuestCode,
} from "./guestCode";
import { isExpired } from "./schedule";

// 回数の制限。同じ端末（IPアドレス）から、決まった時間のあいだに何回までできるか
const RATE_LIMITS = {
  // 復帰用コードの入力ミス：15分に10回まで
  code: { windowMs: 15 * 60 * 1000, max: 10 },
  // 日程の作成：1時間に10件まで
  create: { windowMs: 60 * 60 * 1000, max: 10 },
  // 参加：1時間に30回まで
  join: { windowMs: 60 * 60 * 1000, max: 30 },
};
// 記録はいちばん長い制限の時間だけ残し、それより古いものは消す
const KEEP_RECORDS_MS = Math.max(...Object.values(RATE_LIMITS).map((limit) => limit.windowMs));

// IPアドレスはそのまま保存せず、サーバーの鍵を使ったハッシュにして回数を数える
async function rateLimitKey(kind) {
  const forwarded = (await headers()).get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0].trim() || "unknown";
  return keyedHash("rate-limit", `${kind}:${ip}`);
}

// 制限を超えていれば true
export async function isRateLimited(kind) {
  const { windowMs, max } = RATE_LIMITS[kind];
  const key = await rateLimitKey(kind);
  const since = new Date(Date.now() - windowMs);
  return (await prisma.rateLimitHit.count({ where: { key, createdAt: { gte: since } } })) >= max;
}

// 1回分を記録する（古い記録はついでに消す）
export async function recordRateLimit(kind) {
  await prisma.rateLimitHit.create({ data: { key: await rateLimitKey(kind) } });
  await prisma.rateLimitHit.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_RECORDS_MS) } } });
}

// メンバーに新しい復帰用コードを発行し、ハッシュを保存してコードを返す（前のコードは使えなくなる）
export async function issueCode(memberId) {
  // 50ビットあるので重なることはまずないが、重なったら作り直す
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateGuestCode();
    try {
      await prisma.member.update({ where: { id: memberId }, data: { guestCodeHash: hashGuestCode(normalizeGuestCode(code)) } });
      return code;
    } catch (error) {
      if (error?.code !== "P2002") throw error;
    }
  }
  throw new Error("復帰用コードを発行できませんでした");
}

// 復帰用コード（そろえた形）からメンバーを探す
export async function findMemberByCode(normalized) {
  if (!normalized) return null;
  return prisma.member.findUnique({ where: { guestCodeHash: hashGuestCode(normalized) } });
}

// このブラウザに、その日程の参加者として戻るためのコードを保存する
export async function setMemberCookie(eventId, code) {
  (await cookies()).set(memberCookieName(eventId), normalizeGuestCode(code), MEMBER_COOKIE_OPTIONS);
}

export async function clearMemberCookie(eventId) {
  (await cookies()).delete(memberCookieName(eventId));
}

// 日程を作ったブラウザの印を保存・削除する（DB には鍵付きハッシュだけを入れる）
export async function setCreatorCookie(eventId, key) {
  (await cookies()).set(creatorCookieName(eventId), key, MEMBER_COOKIE_OPTIONS);
}

export async function clearCreatorCookie(eventId) {
  (await cookies()).delete(creatorCookieName(eventId));
}

// このブラウザが、その日程を作ったブラウザか
export async function isCreatorBrowser(event) {
  const key = (await cookies()).get(creatorCookieName(event.id))?.value;
  return Boolean(key && event.creatorKeyHash && keyedHash("creator", key) === event.creatorKeyHash);
}

// このブラウザに保存してある、その日程の復帰用コード（見せる形）。なければ null
export async function readMemberCode(eventId) {
  const normalized = normalizeGuestCode((await cookies()).get(memberCookieName(eventId))?.value);
  return normalized ? formatGuestCode(normalized) : null;
}

// この日程で操作しているのは誰か（Cookie のコードから探す）。その日程のメンバーでなければ null
export async function getMember(eventId) {
  const normalized = normalizeGuestCode((await cookies()).get(memberCookieName(eventId))?.value);
  const member = await findMemberByCode(normalized);
  return member?.eventId === eventId ? member : null;
}

// このブラウザで参加している日程（トップページから開けるようにする）。
// Cookie に入っているコードを一括でハッシュ化し、1回の問い合わせで有効かつ期限内のものだけを新しい順に最大20件返す
export async function listBrowserEvents(today) {
  const prefix = memberCookieName("");
  const expectedEventByHash = new Map();
  for (const cookie of (await cookies()).getAll()) {
    if (!cookie.name.startsWith(prefix)) continue;
    const eventId = cookie.name.slice(prefix.length);
    const normalized = normalizeGuestCode(cookie.value);
    if (!eventId || !normalized) continue;
    expectedEventByHash.set(hashGuestCode(normalized), eventId);
  }
  if (expectedEventByHash.size === 0) return [];

  const members = await prisma.member.findMany({
    where: { guestCodeHash: { in: [...expectedEventByHash.keys()] } },
    include: { event: true },
  });

  return members
    .filter((m) => m.event && expectedEventByHash.get(m.guestCodeHash) === m.eventId && !isExpired(m.event, today))
    .sort((a, b) => b.event.createdAt - a.event.createdAt)
    .slice(0, 20)
    .map((m) => ({
      token: m.event.token,
      title: m.event.title,
      rangeStart: m.event.rangeStart,
      rangeEnd: m.event.rangeEnd,
      nickname: m.name,
    }));
}

// 復帰用コードを確かめる。正しければ日程と、Cookie に入れる値を返す（Cookie はまだ保存しない）
export async function verifyCode(rawCode) {
  if (await isRateLimited("code")) {
    return { error: "コードの入力を何度も間違えたため、しばらく受け付けられません。15分ほど待ってからお試しください" };
  }

  const code = normalizeGuestCode(rawCode);
  const member = await findMemberByCode(code);
  const event = member && (await prisma.event.findUnique({ where: { id: member.eventId } }));
  if (!event) {
    await recordRateLimit("code");
    return { error: "コードが見つかりません。入力した文字を確かめてください" };
  }

  return { ok: true, eventId: event.id, token: event.token, code };
}
