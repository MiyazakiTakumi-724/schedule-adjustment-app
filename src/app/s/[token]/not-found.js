import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { primaryButtonClass } from "@/components/ui";

export const metadata = {
  title: "日程が見つかりません | 日程調整アプリ",
  robots: { index: false, follow: false },
};

export default function EventNotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader logoHref="/" />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 py-16 text-center">
        <h1 className="heading text-2xl">この日程は見つかりません</h1>
        <p className="phrase leading-relaxed text-ink-sub">
          リンクが間違っているか、期限が過ぎて消えた可能性があります。日程は、期間が終わって30日たつと自動で消えます。
        </p>
        <Link href="/" className={`${primaryButtonClass} mt-2 min-h-12`}>
          トップページへ
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
