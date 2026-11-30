"use client";
import Modal from "@/components/Modal";

// 作成者だけが開ける「メンバーを整理」シート。未提出の人や重複して参加した人を外せる
export default function MemberManageModal({ members, meId, error, onRemove, onClose }) {
  const others = members
    .filter((m) => m.id !== meId)
    .sort((a, b) => Number(a.submitted) - Number(b.submitted));

  return (
    <Modal
      title="メンバーを整理"
      description="未提出のままの人や、重複して参加した人を外せます。外された人の行ける日と投票は消えます。"
      onClose={onClose}
    >
      <div className="flex flex-col gap-3">
        {error && (
          <p role="alert" className="rounded-lg bg-[#FCECE8] px-3.5 py-2.5 text-sm font-bold text-danger">
            {error}
          </p>
        )}
        {others.length === 0 ? (
          <p className="rounded-xl bg-ground/60 px-4 py-5 text-center text-sm text-ink-muted">ほかに参加しているメンバーはいません。</p>
        ) : (
          <ul className="flex max-h-[55dvh] flex-col gap-2 overflow-y-auto pr-0.5">
            {others.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-line-soft bg-ground/40 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{member.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        member.submitted ? "bg-line-soft text-primary" : "bg-[#FCECE8] text-danger"
                      }`}
                    >
                      {member.submitted ? "提出済み" : "未提出"}
                    </span>
                    <span className="text-ink-muted">
                      {member.availability.length === 0 ? "行ける日なし" : `${member.availability.length}日選択`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(member)}
                  className="inline-flex min-h-10 shrink-0 items-center rounded-lg border border-danger/40 px-3 text-xs font-bold text-danger transition-colors hover:bg-[#FCECE8] focus-visible:outline-2 focus-visible:outline-danger"
                >
                  外す
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
