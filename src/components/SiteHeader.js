import Link from "next/link";

const logoClass = "inline-flex items-center gap-2 heading text-lg text-ink";

// 小さなカレンダーのマーク（上の帯と、昼・夜・両方の3色の点）
function LogoMark() {
  return (
    <span aria-hidden="true" className="flex h-5 w-5.5 flex-col overflow-hidden rounded-[4px] border-2 border-primary bg-paper">
      <span className="h-1 bg-primary" />
      <span className="flex flex-1 items-center justify-center gap-[2px]">
        <span className="size-[3px] rounded-full bg-slot-day" />
        <span className="size-[3px] rounded-full bg-slot-night" />
        <span className="size-[3px] rounded-full bg-slot-both" />
      </span>
    </span>
  );
}

// ヘッダーの右に置く「トップへ」のリンク
export function BackToTopLink() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center text-sm font-bold text-primary transition-colors hover:text-primary-hover">
      ← トップへ
    </Link>
  );
}

// width はトップページだけ広げる（max-w-280）
export default function SiteHeader({ logoHref, children, width = "max-w-200" }) {
  const logo = (
    <>
      <LogoMark />
      日程調整アプリ
    </>
  );

  return (
    <header className={`mx-auto flex w-full ${width} flex-wrap items-center justify-between gap-4 px-5 py-4.5 sm:px-6`}>
      {logoHref ? (
        <Link href={logoHref} className={`${logoClass} hover:text-primary`}>
          {logo}
        </Link>
      ) : (
        <span className={logoClass}>{logo}</span>
      )}
      {children && <div className="flex items-center gap-4 sm:gap-5">{children}</div>}
    </header>
  );
}
