"use client";
import { useId, useState, useTransition } from "react";
import { secondaryButtonClass, textFieldClass } from "./ui";
import { submitServerAction } from "@/lib/runServerAction";

// 復帰用コードを入力して、その日程に自分として戻る。
// action は Server Action（signInWithCode）。正しいコードなら、サーバーがそのまま日程ページへ移す
export default function GuestCodeForm({ action, initialError = "", label = "復帰用コードで戻る" }) {
  const [prevInitialError, setPrevInitialError] = useState(initialError);
  const [error, setError] = useState(initialError);
  const [isPending, startTransition] = useTransition();
  const inputId = useId();

  if (initialError !== prevInitialError) {
    setPrevInitialError(initialError);
    setError(initialError);
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setError("");
        startTransition(async () => {
          const result = await submitServerAction(() => action(null, formData));
          if (result?.error) setError(result.error);
        });
      }}
      className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-bold text-ink-sub">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          name="code"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          placeholder="例：K7QM3-XRP4N"
          className={`${textFieldClass} min-w-0 flex-1 font-bold tracking-wider uppercase placeholder:font-normal placeholder:normal-case placeholder:tracking-normal`}
        />
        <button type="submit" disabled={isPending} className={`${secondaryButtonClass} min-h-12 shrink-0 px-4 text-sm`}>
          戻る
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
