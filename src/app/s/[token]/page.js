import { cache } from "react";
import { notFound } from "next/navigation";
import SiteHeader, { BackToTopLink } from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import TravelAppPromo from "@/components/TravelAppPromo";
import { formatDateRange, todayInJapan } from "@/lib/dates";
import { loadEventByToken } from "@/lib/events";
import { getMember, isCreatorBrowser, readMemberCode } from "@/lib/memberSession";
import ScheduleClient from "./ScheduleClient";

// メタデータとページ本体で、同じリクエストの中では1回だけ読む
const loadEvent = cache((token) => loadEventByToken(token, todayInJapan()));

// リンクを LINE などで送ったときに、タイトルと期間がプレビューに出るようにする
export async function generateMetadata({ params }) {
  const { token } = await params;
  const event = await loadEvent(token);
  // 日程ページは、リンクを知っている人だけが見るものなので検索に出さない
  const robots = { index: false, follow: false };
  if (!event) return { title: "日程が見つかりません | 日程調整アプリ", robots };

  const title = `『${event.title}』の日程調整`;
  const description = `${formatDateRange(event.rangeStart, event.rangeEnd)}。行ける日を付けて、みんなで日程を探しましょう。`;
  // ページで openGraph を決めると、ルートのプレビュー画像（app/opengraph-image.js）が引き継がれないので、同じ画像を指定する
  const image = { url: "/opengraph-image", width: 1200, height: 630, alt: "日程調整アプリ" };
  return {
    title: `${title} | 日程調整アプリ`,
    description,
    openGraph: { title, description, siteName: "日程調整アプリ", type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
    robots,
  };
}

export default async function SchedulePage({ params, searchParams }) {
  const { token } = await params;
  const { joined, reissued } = await searchParams;
  const event = await loadEvent(token);
  if (!event) notFound();

  const me = await getMember(event.id);
  const canClaimCreator = !me && !event.members.some((m) => m.isCreator) && (await isCreatorBrowser(event));
  // 参加した直後・コードを発行し直した直後だけ、Cookie のコードを見せる
  const code = me && (joined === "1" || reissued === "1") ? await readMemberCode(event.id) : null;
  const sheet = code ? { code, kind: reissued === "1" ? "reissued" : "joined" } : null;

  // 画面に送るのは表示に要るものだけ（コードのハッシュは送らない）
  const members = event.members.map((m) => ({
    id: m.id,
    name: m.name,
    submitted: m.submitted,
    isCreator: m.isCreator,
    voteDate: m.voteDate,
    voteSlot: m.voteSlot,
    availability: m.availability.map((a) => ({ date: a.date, slot: a.slot })),
  }));

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader logoHref="/">
        <BackToTopLink />
      </SiteHeader>
      <main className="mx-auto flex w-full max-w-200 flex-1 flex-col px-5 pt-2 pb-12 sm:px-6 md:pt-6">
        <ScheduleClient
          event={{
            id: event.id,
            token: event.token,
            title: event.title,
            rangeStart: event.rangeStart,
            rangeEnd: event.rangeEnd,
            askTimeOfDay: event.askTimeOfDay,
            decidedDate: event.decidedDate,
            decidedSlot: event.decidedSlot,
          }}
          members={members}
          meId={me?.id ?? null}
          isCreatorBrowser={canClaimCreator}
          sheet={sheet}
        />
      </main>
      <TravelAppPromo />
      <SiteFooter />
    </div>
  );
}
