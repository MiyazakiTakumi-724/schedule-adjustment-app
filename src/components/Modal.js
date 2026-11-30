"use client";
import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "./icons";
import { lockBodyScroll } from "@/lib/scrollLock";

const FIRST_FIELD =
  '[data-autofocus="true"], input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea';
const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
// モーダルの上に確認シートを重ねたとき、最前面のモーダルだけが Escape と Tab を扱う
const openPanels = [];

// スマホは下から出るボトムシート、sm以上は中央モーダル。
// onClose を渡さない場合は閉じられないモーダルになる（復帰用コードの案内など）。
export default function Modal({ title, description, onClose, children }) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    const panel = panelRef.current;
    if (panel) openPanels.push(panel);
    const previouslyFocused = document.activeElement;
    // シートを重ねても、最後の1つが閉じたときにスクロールが戻るようにする
    const unlockScroll = lockBodyScroll();
    const initialTarget = panel?.querySelector(FIRST_FIELD) ?? panel;
    initialTarget?.focus?.();

    return () => {
      const idx = openPanels.lastIndexOf(panel);
      if (idx !== -1) openPanels.splice(idx, 1);
      unlockScroll();
      previouslyFocused?.focus?.();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const panel = panelRef.current;
      if (!panel || openPanels[openPanels.length - 1] !== panel) return;
      if (event.key === "Escape" && onClose) {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !panel.contains(document.activeElement) || document.activeElement === panel) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink/55" onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-2xl bg-paper px-5 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-8 sm:shadow-[0_24px_48px_-24px_rgb(16_55_43_/_0.45)]"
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
          <p id={descId} className="-mt-3 mb-5 text-sm leading-relaxed text-ink-sub">
            {description}
          </p>
        )}

        {children}
      </div>
    </>
  );
}
