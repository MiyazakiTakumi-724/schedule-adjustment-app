"use client";
import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ConfirmDialog";
import { CheckIcon } from "@/components/icons";
import { primaryButtonClass, textButtonClass } from "@/components/ui";
import { runServerAction } from "@/lib/runServerAction";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import {
  castVote,
  clearDecision,
  clearVote,
  decideSchedule,
  removeMember,
  replaceAvailability,
  setAvailability,
  submitAvailability,
  unsubmitAvailability,
} from "./actions";
import AvailabilityCalendar from "./AvailabilityCalendar";
import CodeSheet from "./CodeSheet";
import EventSummary from "./EventSummary";
import EveryoneTable from "./EveryoneTable";
import InviteLinkBox from "./InviteLinkBox";
import JoinForm from "./JoinForm";
import MemberManageModal from "./MemberManageModal";
import MemberSettings from "./MemberSettings";
import VoteSection from "./VoteSection";
import { formatShortDate } from "@/lib/dates";
import { schedulePhase } from "@/lib/schedule";

// 自分の行ける日への変更を、サーバーの応答を待たずに画面へ反映する
function applyChange(list, change) {
  if (change.replace) return change.replace;
  const rest = list.filter((a) => a.date !== change.date);
  return change.slot ? [...rest, { date: change.date, slot: change.slot }] : rest;
}

function ErrorMessage({ text }) {
  return (
    <p role="alert" className="rounded-lg bg-[#FCECE8] px-4 py-3 text-sm font-bold text-danger">
      {text}
    </p>
  );
}

// 日程ページの中身。上から「概要（決まった日程） → 招待リンク → 自分の行ける日 → みんなの表 → 日程希望 → 自分の設定」
export default function ScheduleClient({ event, members, meId, isCreatorBrowser = false, sheet }) {
  const [isPending, startTransition] = useTransition();
  const [confirmDialog, confirm] = useConfirm();
  const router = useRouter();
  // 失敗したときのエラー。押した欄のそばに出す（area は "mine"＝自分の行ける日、"vote"＝投票、"members"＝メンバー整理）
  const [error, setError] = useState(null);
  const [managingMembers, setManagingMembers] = useState(false);
  const meOnServer = members.find((m) => m.id === meId) ?? null;

  // 自分の行ける日・提出・投票・メンバー除外は、押した直後に画面へ反映する（失敗したら自然に元へ戻る）
  const [myAvailability, changeAvailability] = useOptimistic(meOnServer?.availability ?? [], applyChange);
  const [mySubmitted, setMySubmitted] = useOptimistic(meOnServer?.submitted ?? false);
  const [myVote, setMyVote] = useOptimistic(
    meOnServer?.voteDate ? { date: meOnServer.voteDate, part: meOnServer.voteSlot ?? null } : null
  );
  // 作成者が確定した日程
  const [decided, setDecided] = useOptimistic(event.decidedDate ? { date: event.decidedDate, part: event.decidedSlot ?? null } : null);
  const [removedIds, addRemovedId] = useOptimistic([], (ids, id) => (ids.includes(id) ? ids : [...ids, id]));

  // ほかの人の変更も見えるよう、開いている間は読み直す（保存中は、押した直後の表示が戻らないよう止める）
  useAutoRefresh({ paused: isPending });

  // 表や投票には、自分の分と除外したメンバーを押した直後の値に置き換えたものを渡す
  const view = members
    .filter((m) => !removedIds.includes(m.id))
    .map((m) =>
      m.id === meId
        ? { ...m, availability: myAvailability, submitted: mySubmitted, voteDate: myVote?.date ?? null, voteSlot: myVote?.part ?? null }
        : m
    );
  const me = view.find((m) => m.id === meId) ?? null;
  const phase = schedulePhase(view);

  const run = (area, optimistic, action) => {
    setError(null);
    startTransition(async () => {
      optimistic?.();
      const result = await runServerAction(action);
      if (result.error) {
        setError({ area, text: result.error });
        // だれかが参加した・修正したなどで断られたときは、最新の状態を読み直す
        router.refresh();
      }
    });
  };

  const submit = async () => {
    if (
      myAvailability.length === 0 &&
      !(await confirm({ title: "行ける日が1日も付いていません", message: "このまま提出しますか？", confirmLabel: "提出する" }))
    ) {
      return;
    }
    run("mine", () => setMySubmitted(true), () => submitAvailability(event.id));
  };

  const replaceAllAvailability = async (entries) => {
    if (entries.length === 0 && myAvailability.length > 0) {
      const ok = await confirm({
        title: "行ける日をすべて外しますか？",
        message: "これまでに付けた行ける日がすべて消えます。",
        confirmLabel: "全部外す",
        danger: true,
      });
      if (!ok) return;
    } else if (
      event.askTimeOfDay &&
      entries.length > 0 &&
      myAvailability.some((a) => entries.every((e) => e.date !== a.date || e.slot !== a.slot))
    ) {
      const ok = await confirm({
        title: "いま付けている行ける日を上書きしますか？",
        message: "まとめて選ぶと、いま付いている行ける日や時間帯は上書きされます。",
        confirmLabel: "上書きする",
      });
      if (!ok) return;
    }
    run("mine", () => changeAvailability({ replace: entries }), () => replaceAvailability(event.id, entries));
  };

  const slotText = (date, part) => `${formatShortDate(date)}${part ? (part === "day" ? " 昼" : " 夜") : ""}`;

  const decide = async (date, part) => {
    const ok = await confirm({
      title: `${slotText(date, part)} に確定しますか？`,
      message: "日程ページのいちばん上に、決まった日程として出ます。あとで変えたり、取り消したりできます。",
      confirmLabel: "確定する",
    });
    if (ok) run("vote", () => setDecided({ date, part }), () => decideSchedule(event.id, date, part));
  };

  const undecide = async () => {
    const ok = await confirm({
      title: "確定を取り消しますか？",
      message: "決まった日程の表示が消えます。みんなの行ける日や希望はそのままです。",
      confirmLabel: "取り消す",
      danger: true,
    });
    if (ok) run("vote", () => setDecided(null), () => clearDecision(event.id));
  };

  const expelMember = async (member) => {
    const ok = await confirm({
      title: `${member.name}さんをこの日程から外しますか？`,
      message: "この人の行ける日と投票が消えます。元に戻せません。",
      confirmLabel: "外す",
      danger: true,
    });
    if (ok) run("members", () => addRemovedId(member.id), () => removeMember(event.id, member.id));
  };

  return (
    <div className="flex flex-col gap-8">
      <EventSummary event={event} members={view} decided={decided} />
      <InviteLinkBox event={event} />

      {!me && <JoinForm event={event} isCreatorBrowser={isCreatorBrowser} />}
      {me && (
        <section aria-labelledby="mine" className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="mine" className="text-lg font-black">
              {me.name}の行ける日
            </h2>
            {!mySubmitted && (
              <p className="phrase text-sm leading-relaxed text-ink-sub">
                {event.askTimeOfDay ? "「昼・夜・両方」を選んでから、行ける日を押してください。" : "行ける日を押してください。"}
                付け終わったら下の「行ける日を提出する」を押します。
              </p>
            )}
          </div>
          {error?.area === "mine" && <ErrorMessage text={error.text} />}
          <AvailabilityCalendar
            event={event}
            availability={myAvailability}
            locked={mySubmitted}
            onSet={(date, slot) => run("mine", () => changeAvailability({ date, slot }), () => setAvailability(event.id, date, slot))}
            onReplace={replaceAllAvailability}
          />
          {mySubmitted ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-line-soft/60 px-4.5 py-3">
              <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                <CheckIcon />
                提出済み
              </span>
              <button
                type="button"
                onClick={() => run("mine", () => setMySubmitted(false), () => unsubmitAvailability(event.id))}
                className={`${textButtonClass} -mr-2.5 hover:text-primary`}>
                修正する
              </button>
            </div>
          ) : (
            <button type="button" onClick={submit} className={`${primaryButtonClass} min-h-13 text-base`}>
              行ける日を提出する
            </button>
          )}
        </section>
      )}

      <EveryoneTable
        event={event}
        members={view}
        meId={meId}
        decided={decided}
        isCreator={Boolean(me?.isCreator)}
        onManageMembers={() => {
          setError(null);
          setManagingMembers(true);
        }}
      />
      {phase === "voting" && (
        <VoteSection
          event={event}
          members={view}
          me={me}
          decided={decided}
          onDecide={decide}
          onClearDecision={undecide}
          onManageMembers={() => {
            setError(null);
            setManagingMembers(true);
          }}
          error={error?.area === "vote" ? <ErrorMessage text={error.text} /> : null}
          onVote={(date, part) => run("vote", () => setMyVote({ date, part }), () => castVote(event.id, date, part))}
          onClear={() => run("vote", () => setMyVote(null), () => clearVote(event.id))}
        />
      )}
      {me && <MemberSettings event={event} me={me} />}
      {managingMembers && me?.isCreator && (
        <MemberManageModal
          members={view}
          meId={me.id}
          error={error?.area === "members" ? error.text : ""}
          onRemove={expelMember}
          onClose={() => setManagingMembers(false)}
        />
      )}
      {sheet && me && <CodeSheet event={event} sheet={sheet} />}
      {confirmDialog}
    </div>
  );
}
