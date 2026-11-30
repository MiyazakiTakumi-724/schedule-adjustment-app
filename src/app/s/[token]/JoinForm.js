"use client";
import { useState, useTransition } from "react";
import GuestCodeForm from "@/components/GuestCodeForm";
import { primaryButtonClass, textFieldClass } from "@/components/ui";
import { LIMITS } from "@/lib/limits";
import { submitServerAction } from "@/lib/runServerAction";
import { signInWithCode } from "@/app/actions";
import { joinEvent } from "./actions";

// まだ参加していない人の欄：ニックネームで参加する。前に参加した人は、復帰用コードで戻れる
export default function JoinForm({ event, isCreatorBrowser = false }) {
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  return (
    <section aria-labelledby="join" className="flex flex-col gap-5 rounded-2xl bg-paper px-5 py-6 sm:px-7">
      {isCreatorBrowser && (
        <p className="phrase rounded-xl border border-primary/30 bg-ground/70 px-4 py-3 text-xs leading-relaxed text-ink-sub">
          <b className="text-primary">このブラウザで日程を作りました。</b>
          ここから参加するとあなたが作成者になり、日程の確定やメンバーの整理ができます（スマホなど別の端末から入力したい場合も、先にこのブラウザで参加してから復帰用コードで移ってください）。
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const formData = new FormData(e.currentTarget);
          setError("");
          startTransition(async () => {
            // 参加できたら、サーバーがコードを見せる画面（?joined=1）へ移す
            const result = await submitServerAction(() => joinEvent(event.token, null, formData));
            if (result?.error) setError(result.error);
          });
        }}
        className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="join" className="text-xl font-black">
            参加して、行ける日を付ける
          </h2>
          <p className="text-sm text-ink-sub">ログインは要りません。ほかの人に見えるニックネーム（{LIMITS.nickname}文字まで）を入れてください。</p>
        </div>
        <div className="flex gap-2">
          <input
            name="nickname"
            required
            maxLength={LIMITS.nickname}
            aria-label="ニックネーム"
            placeholder="ニックネーム"
            className={`${textFieldClass} flex-1`}
          />
          <button type="submit" disabled={isPending} className={`${primaryButtonClass} min-h-12 shrink-0`}>
            参加する
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm font-bold text-danger">
            {error}
          </p>
        )}
      </form>
      <div className="border-t border-line-soft pt-4">
        <GuestCodeForm action={signInWithCode} label="前に参加した人は、復帰用コードで戻れます" />
      </div>
    </section>
  );
}
