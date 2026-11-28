// 旅行清算アプリの案内。旅行の日程なら、日程調整から精算までできる旅行清算アプリをすすめる。
// 旅行アプリの水色を使って、このアプリとは別のアプリだと分かるようにする
export const TRAVEL_APP_URL = "https://travel-app-xi-seven.vercel.app/";

export default function TravelAppPromo({ width = "max-w-200" }) {
  return (
    <aside
      aria-labelledby="travel-app-promo"
      className={`mx-auto w-full ${width} px-5 pb-8 sm:px-6`}>
      <div className="flex flex-col gap-3 rounded-xl border-[1.5px] border-travel/30 bg-[#F0F8FD] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
        <div className="flex flex-col gap-1">
          <h2 id="travel-app-promo" className="font-black text-travel">
            旅行の日程を決めるなら
          </h2>
          <p className="phrase text-sm leading-relaxed text-ink-sub">
            旅行清算アプリなら、日程調整から旅行中の立て替えの記録・精算まで、1つでできます。
          </p>
        </div>
        <a
          href={TRAVEL_APP_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-travel px-5 text-sm font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-travel">
          旅行清算アプリを開く
        </a>
      </div>
    </aside>
  );
}
