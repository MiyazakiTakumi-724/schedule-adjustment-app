"use client";
import { useState, useTransition } from "react";
import { useConfirm } from "@/components/ConfirmDialog";
import { GuestCodeDetails } from "@/components/GuestCodePanel";
import Modal from "@/components/Modal";
import { secondaryButtonClass, textButtonClass, textFieldClass } from "@/components/ui";
import { LIMITS } from "@/lib/limits";
import { runServerAction, submitServerAction } from "@/lib/runServerAction";
import { getMyRecoveryCode, leaveEvent, reissueCode, renameMember } from "./actions";

// 自分の設定（参加している人だけ）：ニックネームの変更、コードの確認・発行し直し、この日程から抜ける
export default function MemberSettings({ event, me }) {
  const [confirmDialog, confirm] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [prevServerName, setPrevServerName] = useState(me.name);
  const [name, setName] = useState(me.name);
  const [message, setMessage] = useState(null);
  const [viewingCode, setViewingCode] = useState("");

  if (me.name !== prevServerName) {
    setPrevServerName(me.name);
    setName(me.name);
  }

  // 失敗したときだけエラーを出す（成功したらサーバーが画面を移す・描き直す）
  const run = (action, done) => {
    setMessage(null);
    startTransition(async () => {
      const result = await submitServerAction(action);
      if (result?.error) setMessage({ error: true, text: result.error });
      else if (done) setMessage({ error: false, text: done });
    });
  };

  const rename = (e) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    run(() => renameMember(event.id, null, formData), "ニックネームを変えました");
  };

  const viewCode = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await runServerAction(() => getMyRecoveryCode(event.id));
      if (result.error) setMessage({ error: true, text: result.error });
      else if (result.code) setViewingCode(result.code);
    });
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
      <div className="flex flex-col items-start gap-1 border-t border-line-soft pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:gap-x-2">
          <button type="button" onClick={viewCode} disabled={isPending} className={`${textButtonClass} -ml-2.5 hover:text-primary`}>
            今の復帰用コードを見る
          </button>
          <button type="button" onClick={reissue} disabled={isPending} className={`${textButtonClass} -ml-2.5 hover:text-ink sm:ml-0`}>
            復帰用コードを発行し直す
          </button>
        </div>
        <button type="button" onClick={leave} disabled={isPending} className={`${textButtonClass} -ml-2.5 hover:text-danger sm:-mr-2.5 sm:ml-0`}>
          この日程から抜ける
        </button>
      </div>
      {viewingCode && (
        <Modal
          title="今の復帰用コード"
          description="いま使っているコードや別の端末のリンクを無効にせず、そのまま確認できます。"
          onClose={() => setViewingCode("")}
        >
          <GuestCodeDetails code={viewingCode} eventTitle={event.title} />
        </Modal>
      )}
      {confirmDialog}
    </section>
  );
}
