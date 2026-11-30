import { NextResponse } from "next/server";
import { MEMBER_COOKIE_OPTIONS, memberCookieName } from "@/lib/guestCode";
import { verifyCode } from "@/lib/memberSession";

// 専用リンク（/g/コード）。開くと、このブラウザにその人として戻る印を保存して、日程ページを開く
export async function GET(request, { params }) {
  const { code } = await params;
  const result = await verifyCode(code);
  const headers = { "Cache-Control": "no-store" };
  if (!result.ok) return NextResponse.redirect(new URL("/?code=invalid", request.url), { headers });

  const response = NextResponse.redirect(new URL(`/s/${result.token}`, request.url), { headers });
  response.cookies.set(memberCookieName(result.eventId), result.code, MEMBER_COOKIE_OPTIONS);
  return response;
}
