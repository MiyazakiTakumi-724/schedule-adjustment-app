import { randomInt } from "node:crypto";
import { keyedHash } from "./secretHash";

// 復帰用コード。読み間違えやすい文字（0/O・1/I/L）を除いた31文字から10文字を選ぶ（約50ビット）
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const LENGTH = 10;

// 「K7QM3-XRP4N」のように、5文字ずつハイフンで区切って見せる
export function generateGuestCode() {
  const chars = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return formatGuestCode(chars);
}

// そろえた形（ハイフンなし）のコードを、見せる形にする
export function formatGuestCode(normalized) {
  return `${normalized.slice(0, 5)}-${normalized.slice(5)}`;
}

// 入力されたコードを、比べられる形にそろえる（小文字・空白・ハイフンを許す）。形が違えば null
export function normalizeGuestCode(input) {
  const chars = String(input ?? "")
    .toUpperCase()
    .replace(/[\s-]/g, "");
  if (chars.length !== LENGTH || [...chars].some((c) => !ALPHABET.includes(c))) return null;
  return chars;
}

// DB にはコードそのものではなく、サーバーの鍵を使ったハッシュだけを保存する
// （コードは約50ビットなので、鍵なしのハッシュだと DB が漏れたときに総当たりで割り出せてしまう）
export function hashGuestCode(normalized) {
  return keyedHash("guest-code", normalized);
}

// このブラウザで、その日程の参加者として戻るための Cookie の名前（日程ごと）
export function memberCookieName(eventId) {
  return `m_${eventId}`;
}

// 日程を作ったブラウザの印を入れる Cookie の名前（日程ごと）。このブラウザで参加した人が作成者になる
export function creatorCookieName(eventId) {
  return `c_${eventId}`;
}

export const MEMBER_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 400, // ブラウザが許す最長（約400日）
};
