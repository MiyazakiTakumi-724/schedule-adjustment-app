"use client";
import { useState } from "react";
import { LinkIcon } from "@/components/icons";
import { secondaryButtonClass } from "@/components/ui";
import { shareOrCopy } from "@/lib/share";
import { useCanShare, useOrigin } from "@/lib/useBrowser";

// 招待リンク（この日程ページの URL）と、送る（スマホ）・コピー（PC）のボタン。
// URL は文字でも出すので、コピーできない環境でも長押しや選択で写せる
export default function InviteLinkBox({ event }) {
  const [message, setMessage] = useState(null);
  const shareable = useCanShare();
  const origin = useOrigin();
  const url = origin ? `${origin}/s/${event.token}` : "";

  const flash = (next) => {
    setMessage(next);
    setTimeout(() => setMessage(null), 2500);
  };

  const share = async () => {
    const result = await shareOrCopy({
      title: `${event.title}の日程調整`,
      text: `「${event.title}」の行ける日を付けてください`,
      url,
    });
    if (result === "copied") flash({ error: false, text: "リンクをコピーしました" });
    if (result === "failed") flash({ error: true, text: "コピーできませんでした。リンクの文字を長押しして写してください" });
  };

  return (
    <section aria-labelledby="invite" className="flex flex-col gap-2">
      <h2 id="invite" className="text-sm font-bold text-ink-sub">
        招待リンク（このリンクを送ると、みんなが参加できます）
      </h2>
      <div className="flex items-center gap-2 rounded-lg border-[1.5px] border-line-dashed bg-paper py-1.5 pr-1.5 pl-3">
        <a href={url || undefined} className="min-w-0 flex-1 truncate text-sm text-primary underline select-all">
          {url || "招待リンク"}
        </a>
        <button
          type="button"
          onClick={share}
          className={`${secondaryButtonClass} min-h-10 shrink-0 gap-1.5 px-3 text-sm whitespace-nowrap`}>
          <LinkIcon className="shrink-0" />
          {shareable ? "送る" : "コピー"}
        </button>
      </div>
      <p
        role={message?.error ? "alert" : "status"}
        className={`min-h-4 text-xs font-bold ${message?.error ? "text-danger" : "text-primary"}`}>
        {message?.text}
      </p>
    </section>
  );
}
