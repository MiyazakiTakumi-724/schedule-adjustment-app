import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import TravelAppPromo from "@/components/TravelAppPromo";
import GuestCodeForm from "@/components/GuestCodeForm";
import { formatDateRange, todayInJapan } from "@/lib/dates";
import { listBrowserEvents } from "@/lib/memberSession";
import { signInWithCode } from "./actions";
import CreateEventForm from "./CreateEventForm";

const CODE_INVALID = "コードが見つかりません。入力した文字を確かめてください";

export default async function Home({ searchParams }) {
  const { code } = await searchParams;
  const today = todayInJapan();
  // このブラウザで参加している日程（コードを入れなくても、ここから開ける）
  const events = await listBrowserEvents(today);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto flex w-full max-w-200 flex-1 flex-col gap-6 px-5 pt-4 pb-12 sm:px-6 md:pt-10">
        <div className="flex flex-col gap-2">
          <h1 className="heading text-[clamp(30px,5vw,44px)] leading-tight">
            みんなの<span className="text-primary">行ける日</span>を、
            <br className="sm:hidden" />
            かんたんに。
          </h1>
          <p className="phrase max-w-[32em] leading-relaxed text-ink-sub">
            飲み会などの日程を、ログインなしで決められます。タイトルと期間を入れて、できたリンクを送るだけ。
          </p>
        </div>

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

        <section aria-labelledby="create" className="rounded-2xl bg-paper px-5 py-6 shadow-[0_18px_36px_-28px_rgb(16_55_43/0.45)] sm:px-7">
          <h2 id="create" className="mb-5 text-xl font-black">
            日程を作る
          </h2>
          <CreateEventForm today={today} />
        </section>

        <section className="rounded-xl bg-paper px-5 py-5 sm:px-7">
          <GuestCodeForm action={signInWithCode} initialError={code === "invalid" ? CODE_INVALID : ""} />
          <p className="phrase mt-2 text-xs leading-relaxed text-ink-muted">
            別のスマホやパソコンで参加した日程は、参加したときに出たコードで戻れます。
          </p>
        </section>
      </main>

      <TravelAppPromo />
      <SiteFooter />
    </div>
  );
}
