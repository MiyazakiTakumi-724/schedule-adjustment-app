"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/Modal";
import { useConfirm } from "@/components/ConfirmDialog";
import { GuestCodeDetails } from "@/components/GuestCodePanel";
import { primaryButtonClass } from "@/components/ui";

const HEADINGS = {
  joined: "参加しました",
  reissued: "新しいコードを発行しました（前のコードは使えません）",
};

// 参加した直後・コードを発行し直した直後に、復帰用コードと専用リンクを見せるシート。
// 閉じるボタンはなく、コードを控えずに進もうとしたら一度だけ確かめる
export default function CodeSheet({ event, sheet }) {
  const router = useRouter();
  const [confirmDialog, confirm] = useConfirm();
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(true);
  if (!open) return null;

  const close = async () => {
    if (!saved) {
      const ok = await confirm({
        title: "復帰用コードを控えましたか？",
        message:
          "控えずに進むと、別のスマホやブラウザからは戻れなくなります（このブラウザなら開けます）。メモやスクリーンショットで控えた場合は、そのまま進んで大丈夫です。",
        confirmLabel: "控えたので進む",
      });
      if (!ok) return;
    }
    setOpen(false);
    // ?joined=1 を消して、読み込み直してもシートが出ないようにする
    router.replace(`/s/${event.token}`, { scroll: false });
  };

  return (
    <>
      <Modal title={HEADINGS[sheet.kind]}>
        <div className="flex flex-col gap-4">
          {/* コードをなくすと別の端末から戻れなくなるのが一番困るので、コードのすぐ上で必ず控えてもらう */}
          <div className="rounded-r-lg border-l-4 border-[#B42F23] bg-[#FCECE8] px-3.5 py-2.5">
            <p className="font-bold text-[#B42F23]">コードを控えてください</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-sub">
              別のスマホやブラウザで開くときに必要です。このブラウザなら、次からはトップページから開けます。
            </p>
          </div>
          <GuestCodeDetails code={sheet.code} eventTitle={event.title} onSaved={() => setSaved(true)} />
          <button type="button" onClick={close} className={`${primaryButtonClass} min-h-13 text-base`}>
            行ける日を付ける
          </button>
        </div>
      </Modal>
      {confirmDialog}
    </>
  );
}
