"use client";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, LinkIcon } from "./icons";
import { secondaryButtonClass } from "./ui";
import { shareOrCopy } from "@/lib/share";
import { useCanShare, useOrigin } from "@/lib/useBrowser";

// 復帰用コードと、「コードをコピー」「リンクを自分に送る」のボタン、注意書き
// onSaved は、コードをコピーしたか、リンクを送った（コピーした）ときに呼ぶ
export function GuestCodeDetails({ code, eventTitle, onSaved }) {
  const [done, setDone] = useState("");
  const timerRef = useRef(null);
  // 共有メニューがある端末（スマホなど）は「自分あてに送る」、ない端末（多くのPC）は「リンクをコピー」
  const shareable = useCanShare();
  const origin = useOrigin();
  const personalUrl = origin ? `${origin}/g/${code}` : "";

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const flash = (message) => {
    clearTimeout(timerRef.current);
    setDone(message);
    timerRef.current = setTimeout(() => setDone(""), 2500);
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      flash("コードをコピーしました");
      onSaved?.();
    } catch {
      flash("コピーできませんでした。メモしておいてください");
    }
  };

  const sendLink = async () => {
    const shareUrl = personalUrl || `${window.location.origin}/g/${code}`;
    const result = await shareOrCopy({
      title: `${eventTitle}（自分用）`,
      text: `「${eventTitle}」の日程調整に、自分として戻るためのリンクです（人には教えないでください）`,
      url: shareUrl,
    });
    if (result === "copied") flash("専用リンクをコピーしました");
    if (result === "shared" || result === "copied") onSaved?.();
    if (result === "failed") flash("コピーできませんでした。コードをメモしておいてください");
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-[13px] font-bold text-ink-muted">復帰用コード</p>
        <p className="mt-0.5 heading text-[32px] leading-tight tracking-wider text-primary">{code}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={copyCode} className={`${secondaryButtonClass} min-h-12 px-2 text-sm whitespace-nowrap`}>
          コードをコピー
        </button>
        <button type="button" onClick={sendLink} className={`${secondaryButtonClass} min-h-12 px-2 text-sm whitespace-nowrap`}>
          <LinkIcon className="shrink-0" />
          {shareable ? "自分あてに送る" : "リンクをコピー"}
        </button>
      </div>
      {done && (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
          <CheckIcon />
          {done}
        </p>
      )}
      {personalUrl && (
        <div className="rounded-lg bg-ground/60 px-3 py-2 text-[13px] leading-relaxed">
          <p className="font-bold text-ink-muted">専用リンク：</p>
          <p className="font-mono text-ink-sub wrap-anywhere select-all">
            {origin}/g/
            <wbr />
            <span className="font-bold whitespace-nowrap text-ink">{code}</span>
          </p>
        </div>
      )}
      <p className="text-[13px] leading-relaxed font-bold text-danger">
        このコードとリンクを知っている人は、あなたとして操作できます。本人以外には見せないでください。
      </p>
    </div>
  );
}
