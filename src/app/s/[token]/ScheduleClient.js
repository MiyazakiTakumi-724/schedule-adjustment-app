"use client";
import CodeSheet from "./CodeSheet";
import EventSummary from "./EventSummary";
import InviteLinkBox from "./InviteLinkBox";
import JoinForm from "./JoinForm";
import MemberSettings from "./MemberSettings";

// 日程ページの中身。上から「概要 → 招待リンク → 自分の欄 → みんなの表 → 投票 → 自分の設定」
export default function ScheduleClient({ event, members, meId, sheet }) {
  const me = members.find((m) => m.id === meId) ?? null;

  return (
    <div className="flex flex-col gap-7">
      <EventSummary event={event} members={members} />
      <InviteLinkBox event={event} />
      {!me && <JoinForm event={event} />}
      {me && <MemberSettings event={event} me={me} />}
      {sheet && me && <CodeSheet event={event} sheet={sheet} />}
    </div>
  );
}
