"use client";
import { useState, useTransition } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { secondaryButtonClass, textButtonClass, textFieldClass } from "@/components/ui";
import { LIMITS } from "@/lib/limits";
import { leaveEvent, reissueCode, renameMember } from "./actions";

// 自分の設定（参加している人だけ）：ニックネームの変更、コードの発行し直し、この日程から抜ける
export default function MemberSettings({ event, me }) {
  const [confirmDialog, confirm] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(me.name);
  const [message, setMessage] = useState(null);

  // 失敗したときだけエラーを出す（成功したらサーバーが画面を移す・描き直す）
  const run = (action, done) => {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result?.error) setMessage({ error: true, text: result.error });
        else if (done) setMessage({ error: false, text: done });
      } catch (error) {
        // 画面の移動（redirect）は、そのまま Next.js に任せる
        if (error?.digest?.startsWith?.("NEXT_REDIRECT")) throw error;
        setMessage({ error: true, text: "保存できませんでした。通信状況を確認して、もう一度お試しください。" });
      }
    });
  };

  const rename = (e) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    run(() => renameMember(event.id, null, formData), "ニックネームを変えました");
  };

  const reissue = async () => {
    const ok = await confirm({
      title: "復帰用コードを発行し直しますか？",
      message: "今のコードと専用リンクは使えなくなります。新しいコードを控えてください。",
      confirmLabel: "発行し直す",
    });
    if (ok) run(() => reissueCode(event.id));
  };

  const leave = async () => {
    const ok = await confirm({
      title: "この日程から抜けますか？",
      message: "あなたの行ける日と投票が消えます。元に戻せません。",
      confirmLabel: "抜ける",
      danger: true,
    });
    if (ok) run(() => leaveEvent(event.id));
  };

  return (
    <section aria-labelledby="settings" className="flex flex-col gap-4 rounded-xl bg-paper px-5 py-5 sm:px-7">
      <h2 id="settings" className="text-lg font-black">
        自分の設定
      </h2>
      <form onSubmit={rename} className="flex flex-col gap-1.5">
        <label htmlFor="rename" className="text-sm font-bold text-ink-sub">
          ニックネーム
        </label>
        <div className="flex gap-2">
          <input
            id="rename"
            name="nickname"
            required
            maxLength={LIMITS.nickname}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${textFieldClass} flex-1`}
          />
          <button
            type="submit"
            disabled={isPending || name.trim() === me.name}
            className={`${secondaryButtonClass} min-h-12 shrink-0 px-4 text-sm disabled:opacity-50`}>
            変える
          </button>
        </div>
      </form>
      {message && (
        <p role={message.error ? "alert" : "status"} className={`text-sm font-bold ${message.error ? "text-danger" : "text-primary"}`}>
          {message.text}
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-2 border-t border-line-soft pt-3">
        <button type="button" onClick={reissue} disabled={isPending} className={`${textButtonClass} -ml-2.5 hover:text-ink`}>
          復帰用コードを発行し直す
        </button>
        <button type="button" onClick={leave} disabled={isPending} className={`${textButtonClass} -mr-2.5 hover:text-danger`}>
          この日程から抜ける
        </button>
      </div>
      {confirmDialog}
    </section>
  );
}
