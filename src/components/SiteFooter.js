import Link from "next/link";

export const REPOSITORY_URL = "https://github.com/MiyazakiTakumi-724/schedule-adjustment-app";

const linkClass = "inline-flex min-h-8 items-center font-medium transition-colors hover:text-primary";

// 全ページ共通のフッター。利用規約・プライバシーと、ソースコードへのリンクを置く
export default function SiteFooter({ width = "max-w-200" }) {
  return (
    <footer className={`mx-auto flex w-full ${width} flex-col gap-3 border-t border-line-soft px-5 py-6 text-[13px] text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6`}>
      <nav aria-label="このサイトについて">
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          <li>
            <Link href="/terms" className={linkClass}>
              利用規約・プライバシー
            </Link>
          </li>
          <li>
            <a href={REPOSITORY_URL} target="_blank" rel="noreferrer" className={linkClass}>
              ソースコード（GitHub）
            </a>
          </li>
        </ul>
      </nav>
      <p>© 2026 日程調整アプリ（個人開発）</p>
    </footer>
  );
}
