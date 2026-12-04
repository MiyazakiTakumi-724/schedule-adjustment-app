import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import TravelAppPromo from "@/components/TravelAppPromo";
import GuestCodeForm from "@/components/GuestCodeForm";
import { primaryButtonClass } from "@/components/ui";
import { formatDateRange, todayInJapan } from "@/lib/dates";
import { listBrowserEvents } from "@/lib/memberSession";
import { signInWithCode } from "./actions";
import CalendarIllustration from "./CalendarIllustration";
import CreateEventForm from "./CreateEventForm";

const CODE_INVALID = "コードが見つかりません。入力した文字を確かめてください";
// トップページは旅行清算アプリと同じく広めにする
const WIDE = "max-w-280";

// 使い方。ひとことずつで流れが分かるようにする（くわしい使い方のページは作らない）
const steps = [
  { title: "日程調整をはじめる", description: "タイトルと候補の期間を入れるだけ。昼・夜も聞けます。" },
  { title: "リンクを送る", description: "できたページのリンクを、LINE などでみんなに送ります。" },
  { title: "行ける日を付ける", description: "参加した人が、カレンダーで行ける日を付けて提出します。" },
  { title: "希望を見て決める", description: "みんなの行ける日と希望を見て、作成者が日程を確定します。" },
];

export default async function Home({ searchParams }) {
  const { code } = await searchParams;
  const today = todayInJapan();
  // このブラウザで参加している日程（コードを入れなくても、ここから開ける）
  const events = await listBrowserEvents(today);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader width={WIDE} />

      <main className="flex-1">
        {/* PCは左右2列（右の絵は位置を固定して折り畳み開閉で動かないようにする）、スマホは絵を出さない */}
        <section className={`mx-auto grid w-full ${WIDE} items-start gap-12 px-5 pt-6 pb-16 sm:px-6 md:grid-cols-[1.1fr_1fr] md:gap-14 md:pt-14 md:pb-20`}>
          <div className="flex min-w-0 flex-col">
            <h1 className="heading text-[clamp(38px,6vw,64px)] leading-[1.2]">
              日程<span className="text-primary">調整</span>アプリ
            </h1>
            <p className="phrase mt-4 max-w-[26em] text-[17px] leading-[1.9] text-ink-sub">
              タイトルと期間を入れてリンクを送るだけ。みんなの行ける日から日程を決められます。
            </p>

            <div className="mt-8 flex w-full max-w-lg flex-col gap-4">
              {events.length > 0 && (
                <section aria-labelledby="my-events" className="rounded-xl bg-paper px-5 pt-4 pb-2">
                  <h2 id="my-events" className="text-sm font-bold text-ink-sub">
                    このブラウザで参加中の日程
                  </h2>
                  <ul className="mt-1 divide-y divide-line-soft">
                    {events.map((event) => (
                      <li key={event.token}>
                        <Link
                          href={`/s/${event.token}`}
                          className="flex items-center gap-3 py-3 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-bold">{event.title}</span>
                            <span className="block truncate text-xs text-ink-muted">
                              {event.nickname}・{formatDateRange(event.rangeStart, event.rangeEnd)}
                            </span>
                          </span>
                          <span aria-hidden="true" className="shrink-0 text-lg text-ink-faint">
                            ›
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section
                id="create"
                aria-labelledby="create-heading"
                className="scroll-mt-6 rounded-2xl bg-paper px-5 py-6 shadow-[0_18px_36px_-28px_rgb(16_55_43/0.45)] sm:px-7">
                <h2 id="create-heading" className="mb-5 text-xl font-black">
                  日程を決める
                </h2>
                <CreateEventForm today={today} />
              </section>

              <details open={code === "invalid" || undefined} className="group rounded-xl bg-paper px-5 py-2.5 sm:px-7">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-bold text-primary transition-colors hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                  <span
                    aria-hidden="true"
                    className="text-xs transition-transform motion-reduce:transition-none group-open:rotate-180">
                    ▾
                  </span>
                  別のスマホ・復帰用コードでお持ちの方はこちら
                </summary>
                <div className="mt-2.5 border-t border-line-soft pt-3 pb-2">
                  <GuestCodeForm action={signInWithCode} initialError={code === "invalid" ? CODE_INVALID : ""} />
                  <p className="phrase mt-2 text-xs leading-relaxed text-ink-muted">
                    別のスマホやパソコンで参加した日程は、参加したときに出たコードで戻れます。
                  </p>
                </div>
              </details>
            </div>
          </div>

          <div className="hidden md:sticky md:top-10 md:block md:self-start md:pt-10">
            <CalendarIllustration />
          </div>
        </section>

        <section aria-labelledby="how-heading" className="bg-paper">
          <div className={`mx-auto w-full ${WIDE} px-5 pt-14 pb-16 sm:px-6`}>
            <h2 id="how-heading" className="heading text-3xl">
              使い方
            </h2>
            {/* モックと揃えた番号付きステップ */}
            <ol className="mt-8 grid gap-6 sm:grid-cols-2 md:mt-10 md:grid-cols-4 md:gap-6">
              {steps.map((step, index) => (
                <li key={step.title} className="flex items-start gap-3.5 md:flex-col md:gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="heading text-[17px] leading-snug md:text-lg">{step.title}</h3>
                    <p className="phrase mt-1 max-w-[20em] text-[14px] leading-[1.75] text-ink-sub md:max-w-none">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {/* 使い方を読み終えた位置から、上まで戻らずに始められるようにする */}
            <div className="mt-12 flex flex-col items-start gap-4 border-t-2 border-dashed border-line-dashed pt-9 sm:flex-row sm:items-center sm:justify-between">
              <p className="heading text-xl">さっそく始めましょう</p>
              <a href="#create" className={`${primaryButtonClass} min-h-13 rounded-full! px-7 text-[15px]`}>
                日程調整をはじめる
              </a>
            </div>
          </div>
        </section>
      </main>

      <div className="pt-8">
        <TravelAppPromo width={WIDE} />
      </div>
      <SiteFooter width={WIDE} />
    </div>
  );
}
