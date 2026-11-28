"use client";
import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "./icons";
import { primaryButtonClass } from "./ui";
import { lockBodyScroll } from "@/lib/scrollLock";

const FIRST_FIELD =
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea';

// スマホは下から出るボトムシート、sm以上は中央モーダル。
// onClose を渡さない場合は閉じられないモーダルになる（ニックネーム設定など）。
export default function Modal({ title, description, onClose, children }) {
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    // シートを重ねても、最後の1つが閉じたときにスクロールが戻るようにする
    const unlockScroll = lockBodyScroll();
    panelRef.current?.querySelector(FIRST_FIELD)?.focus();

    return () => {
      unlockScroll();
      previouslyFocused?.focus?.();
    };
  }, []);

  useEffect(() => {
    if (!onClose) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink/55" onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-2xl bg-paper px-5 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-8 sm:shadow-[0_24px_48px_-24px_rgb(16_55_43_/_0.45)]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-sm bg-line-soft sm:hidden" aria-hidden="true" />

        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl font-black">
            {title}
          </h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="-mr-2 flex size-11 shrink-0 items-center justify-center text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
            >
              <CloseIcon />
            </button>
          )}
        </div>

        {description && (
          <p className="-mt-3 mb-5 text-sm leading-relaxed text-ink-sub">{description}</p>
        )}

        {children}
      </div>
    </>
  );
}

export function ModalActions({ submitLabel, onCancel, disabled }) {
  return (
    <div className="flex items-center gap-3 pt-1">
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="hidden min-h-13.5 items-center px-4 text-sm font-bold text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-primary sm:inline-flex"
        >
          キャンセル
        </button>
      )}
      <button
        type="submit"
        disabled={disabled}
        className={`${primaryButtonClass} min-h-13.5 flex-1 text-base`}
      >
        {submitLabel}
      </button>
    </div>
  );
}
