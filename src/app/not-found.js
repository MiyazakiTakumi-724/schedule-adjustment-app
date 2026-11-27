import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { primaryButtonClass } from "@/components/ui";

export const metadata = {
  title: "ページが見つかりません | 日程調整アプリ",
};

// URL が間違っているときに表示する（日程ページの「見つからない」は s/[token]/not-found.js）
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader logoHref="/" />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 pb-24 text-center">
        <p className="heading text-6xl text-line-dashed">404</p>
        <h1 className="heading text-2xl">ページが見つかりません</h1>
        <p className="leading-relaxed text-ink-sub">URLが間違っていないか、確かめてください。</p>
        <Link href="/" className={`${primaryButtonClass} mt-3 min-h-12 px-6`}>
          トップページへ
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
