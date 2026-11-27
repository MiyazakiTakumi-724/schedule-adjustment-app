# 日程調整アプリ 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 飲み会など1日の集まりの日を、ログインなしのゲストだけで探せる日程調整アプリ（トップ・日程ページ）を、旅行清算アプリの仕組みを流用して作る。

**Architecture:** Next.js 16 の App Router と Server Actions。段階・集計・投票の判定は `src/lib/schedule.js` の純粋な関数にまとめ、画面とサーバーで同じものを使う。本人の判定は Cookie の復帰用コードだけで行い（`getMember(eventId)`）、他人の Member ID を受け取る処理は作らない。

**Tech Stack:** Next.js 16.4・React 19.2・Tailwind CSS v4・Prisma 7（`@prisma/adapter-pg`）・PostgreSQL（ローカルは Docker、本番は Neon）・Vitest 5・JavaScript

**Spec:** `docs/superpowers/specs/2026-11-28-schedule-app-design.md`（各タスクの前に該当する章を読むこと）

**流用元:** `../travelproj`（旅行清算アプリ）。「コピー」と書いたファイルは、そこから持ってきて直す。

## Global Constraints

- この版の Next.js は学習データと違うところがある。コードを書く前に `node_modules/next/dist/docs/` の該当するガイドを読む
- 言語は JavaScript（TypeScript にしない）。パスの別名は `@/*` → `./src/*`
- 日付は `"YYYY-MM-DD"` の文字列、計算は UTC（`src/lib/dates.js`）。「今日」は日本時間
- 入力の上限：タイトル30文字、ニックネーム10文字（絵文字も1文字）、期間は92日まで、1つの日程に30人まで
- 回数の制限（同じ IP から）：コードの入力ミス 15分に10回、日程の作成 1時間に10件、参加 1時間に30回
- 期限：`rangeEnd` が「今日 − 30日」より前の日程は、見つからない扱いにする
- 昼＝`"day"`・夜＝`"night"`・両方＝`"both"`。時間帯を聞かない日程の「行ける」は `"both"` で保存し「○」と出す
- 色：昼＝赤・夜＝青・両方＝緑の塗りに白い字「昼」「夜」「両」（時間帯なしは「○」）。白い字との差は 4.5:1 以上
- 確認は `window.confirm` を使わず、アプリの中のシート（`useConfirm`）で出す
- 鍵の環境変数は `APP_SECRET`（`AUTH_SECRET` ではない）。DB は `DATABASE_URL`
- commit は各タスクの最後に1回。**push はしない**
- 画面の文言は日本語。Server Action のエラーは `{ error: "…" }`、成功は `{ ok: true }`

## Review Focus

テストでは確かめにくいが、使う人がつまずきやすいところ。各行の確認は、受け持つタスクに入れてある。

1. **抜けた・期限切れの日程の Cookie が残ったブラウザ**：日程ページを開くと参加フォームが出て、トップの一覧には出ない（エラーにならない）→ Task 3 のテスト、Task 7 の確認
2. **保存中に20秒ごとの読み直しが走る**：押した直後の表示が、古いデータで一瞬戻らない（保存中は読み直しを止める）→ Task 8 の確認
3. **参加直後にコードを控えずにシートを閉じる**：一度だけ確認が出る。`?joined=1` を消したあとに読み込み直しても、シートは二度出ない → Task 7 の確認
4. **日本時間の0時前後**：23時59分（日本時間）に作ると今日、0時を過ぎると明日が「今日」になる → Task 2 のテスト
5. **期間92日・メンバー10人の表を幅375pxのスマホで見る**：日付の列と人数の列が横に流しても動かず、マスの字が読める → Task 8 の確認

---

## ファイルの構成

```
schedule-adjustment-app/
├── package.json, next.config.mjs, vercel.json, jsconfig.json, postcss.config.mjs,
│   eslint.config.mjs, vitest.config.mjs, prisma.config.ts, docker-compose.yml,
│   .gitignore, AGENTS.md, CLAUDE.md, README.md, .github/workflows/ci.yml
├── .claude/launch.json                 開発サーバーの起動設定（commit しない）
├── prisma/schema.prisma, prisma/migrations/
└── src/
    ├── app/
    │   ├── layout.js, globals.css, icon.svg, opengraph-image.js, not-found.js, error.js
    │   ├── page.js                     トップページ
    │   ├── actions.js                  createEvent・signInWithCode
    │   ├── CreateEventForm.js          日程を作るフォーム（client）
    │   ├── terms/page.js               利用規約・プライバシー
    │   ├── g/[code]/route.js           専用リンク
    │   └── s/[token]/
    │       ├── page.js, not-found.js   日程ページ
    │       ├── actions.js              joinEvent と、本人の操作すべて
    │       ├── ScheduleClient.js       日程ページの client の根っこ（楽観的更新・読み直し）
    │       ├── EventSummary.js, InviteLinkBox.js, JoinForm.js, CodeSheet.js, MemberSettings.js
    │       ├── AvailabilityCalendar.js, EveryoneTable.js, VoteSection.js
    ├── components/
    │   ├── SlotChip.js, TravelAppPromo.js
    │   └── （コピー）Modal.js, ConfirmDialog.js, GuestCodePanel.js, GuestCodeForm.js,
    │       SiteHeader.js, SiteFooter.js, LegalPage.js, ui.js, icons.js
    └── lib/
        ├── schedule.js                 段階・集計・投票・期限の判定（純粋な関数）
        ├── eventInput.js               入力チェック
        ├── events.js                   日程の読み込み（期限切れは null）
        ├── memberSession.js            Cookie・コード・回数の制限・getMember
        ├── guestCode.js                コードの作成・そろえ方・ハッシュ・Cookie 名
        └── （コピー）dates.js, share.js, limits.js, runServerAction.js, secretHash.js,
            prisma.js, useAutoRefresh.js, useBrowser.js
```

---

### Task 1: 土台（設定・DB・緑のテーマ・流用する純粋なライブラリ）

**Files:**
- Create（`../travelproj` からコピーして直す）：`package.json`、`next.config.mjs`、`vercel.json`、`jsconfig.json`、`postcss.config.mjs`、`eslint.config.mjs`、`vitest.config.mjs`、`prisma.config.ts`、`.gitignore`、`AGENTS.md`、`CLAUDE.md`、`.github/workflows/ci.yml`、`src/lib/dates.js`（＋`.test.js`）、`src/lib/share.js`（＋`.test.js`）、`src/lib/runServerAction.js`（＋`.test.js`）、`src/lib/secretHash.js`、`src/lib/prisma.js`、`src/lib/useBrowser.js`、`src/lib/useAutoRefresh.js`
- Create（新規）：`docker-compose.yml`、`prisma/schema.prisma`、`src/lib/limits.js`、`src/app/globals.css`、`src/app/layout.js`、`src/app/page.js`（仮）、`.claude/launch.json`、`.env`、`.env.local`

**Interfaces:**
- Produces：Prisma の `Event`・`Member`・`Availability`・`RateLimitHit`（spec 7章のスキーマそのまま）。`LIMITS = { title: 30, nickname: 10 }`、`isWithinLength(text, max)`。`keyedHash(purpose, value)`（`APP_SECRET` を使う）。`dates.js` の既存の関数すべて。Tailwind の色 `paper`・`ground`・`ink`・`ink-sub`・`ink-muted`・`ink-faint`・`primary`・`primary-hover`・`line-soft`・`line-dashed`・`danger`・`slot-day`・`slot-night`・`slot-both`・`travel`（旅行アプリの水色 `#1580C4`）

- [ ] **Step 1: 設定ファイルをコピーして直す**
  - `package.json`：`name` を `schedule-adjustment-app`。`next-auth`・`@auth/prisma-adapter` を外す。ほかの版は travelproj と同じ。`dev` は `next dev -p 3010`
  - `vitest.config.mjs`：`env` を `{ APP_SECRET: "test-secret" }`
  - `secretHash.js`：`process.env.APP_SECRET`、エラー文は「APP_SECRET が設定されていません」
  - `limits.js`：`LIMITS` は `title`・`nickname` だけ。`isWithinLength` はそのまま（`isValidAmount` は持ってこない）
  - `docker-compose.yml`：`postgres:16-alpine`、ユーザー・パスワード・DB 名はすべて `schedule`、ポートは `"5433:5432"`（旅行アプリの 5432 とぶつけない）
  - `.env`：`DATABASE_URL=postgresql://schedule:schedule@localhost:5433/schedule`。`.env.local`：`APP_SECRET=`（`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` で作った値）
  - `.claude/launch.json`：名前 `schedule-dev`、`npm run dev`、ポート 3010
  - `CLAUDE.md`・`AGENTS.md`：travelproj と同じ内容
  - `ci.yml`：そのまま
- [ ] **Step 2: `prisma/schema.prisma` を spec 7章のとおりに書く**
- [ ] **Step 3: `globals.css` を書く**。旅行アプリの `globals.css` から、フォント・`heading` ユーティリティ・`auto-phrase`・`body` の設定を持ってくる。`ticket-*`・`amount` は持ってこない。色は緑系に置き換える。値の目安：`ground #E7F5EE`、`paper #FBFEFC`、`ink #10372B`、`ink-sub #3A5F52`、`ink-muted #50705F`、`ink-faint #7B9A8B`、`primary #0F766E`（深い青緑）、`primary-hover #0B5E58`、`line-soft #CDEBDD`、`line-dashed #93C9B1`、`danger #C8382B`、`slot-day #C8382B`、`slot-night #2563C9`、`slot-both #1F7A3D`、`travel #1580C4`
- [ ] **Step 4: `layout.js` を書く**。旅行アプリの `layout.js` をもとに、`title`・`siteName` を「日程調整アプリ」、`description` を「飲み会などの日程を、ログインなしでみんなの行ける日から探せる日程調整アプリ」、`themeColor` を `#E7F5EE`。`appleWebApp` は外す（PWA はやらない）。`page.js` は仮に「日程調整アプリ」の見出しだけ
- [ ] **Step 5: インストールと DB の作成**

Run: `npm install`、`docker compose up -d`、`npx prisma migrate dev --name init`
Expected: `prisma/migrations/<日時>_init/migration.sql` ができ、「Your database is now in sync with your schema」

- [ ] **Step 6: 確かめる**

Run: `npm run lint`、`npm test`、`npm run build`
Expected: lint はエラーなし。テストは `dates`・`share`・`runServerAction` がすべて PASS。ビルドが成功する

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "set up the project with the travel app's stack, a green theme and the copied date and share helpers"
```

---

### Task 2: 日程調整のルールと入力チェック

**Files:**
- Create：`src/lib/schedule.js`（＋`.test.js`）、`src/lib/eventInput.js`（＋`.test.js`）
- Modify：`src/lib/dates.js`（`todayInJapan` を足す）、`src/lib/dates.test.js`

**Interfaces:**
- Consumes：`dates.js`（`addDays`・`daysBetween`・`eachDay`・`isValidDate`）、`LIMITS`・`isWithinLength`
- Produces（ここでの member は `{ id, submitted, voteDate, voteSlot, availability: [{ date, slot }] }`、event は `{ rangeStart, rangeEnd, askTimeOfDay }`。`part` は `"day" | "night" | null`、null は時間帯を聞かない日程の「その日」）：
  - `dates.js`：`todayInJapan(now = new Date()) → "YYYY-MM-DD"`
  - `schedule.js`：
    - 定数 `MAX_RANGE_DAYS = 92`、`KEEP_DAYS_AFTER_END = 30`、`MAX_MEMBERS = 30`、`SLOTS = ["day", "night", "both"]`、`SLOT_LABELS = { day: "昼", night: "夜", both: "両" }`
    - `partsOf(event) → ["day", "night"] | [null]`
    - `covers(slot, part) → boolean`
    - `slotOn(member, date) → slot | null`
    - `schedulePhase(members) → "collecting" | "voting"`
    - `countAvailable(members, date, part) → number`（提出した人だけ数える）
    - `isAllAvailable(members, date, part) → boolean`（提出した人が2人以上いて、全員が行ける）
    - `voteCandidates(event, member) → Array<{ date, part }>`（日付順、同じ日は昼が先）
    - `isVoteValid(event, member, date, part) → boolean`
    - `voteKey(date, part) → string`（`"2026-12-06:night"`、part が null なら `"2026-12-06:all"`）
    - `tallyVotes(event, members) → Array<{ date, part, voterIds: string[] }>`（数えるのは、提出していて `isVoteValid` を満たす票だけ。並びは `voteCandidates` と同じ）
    - `isExpired(event, today) → boolean`、`expiryCutoff(today) → "YYYY-MM-DD"`（`rangeEnd < expiryCutoff(today)` なら期限切れ）
  - `eventInput.js`：
    - `parseEventForm(formData, today) → { data: { title, rangeStart, rangeEnd, askTimeOfDay } } | { error }`（フォームの名前は `title`・`rangeStart`・`rangeEnd`・`askTimeOfDay`。`askTimeOfDay` は `"on"` なら true。タイトルは前後の空白を除く）
    - `checkNickname(name) → { error } | null`

- [ ] **Step 1: テストを書く**

```js
// dates.test.js に足す
it("decides today in Japan time", () => {
  expect(todayInJapan(new Date("2026-11-28T14:59:59Z"))).toBe("2026-11-28");
  expect(todayInJapan(new Date("2026-11-28T15:00:00Z"))).toBe("2026-11-29");
});
```

```js
// schedule.test.js
const ev = (over = {}) => ({ rangeStart: "2026-12-01", rangeEnd: "2026-12-31", askTimeOfDay: true, ...over });
const m = (id, submitted, days = [], vote = [null, null]) => ({
  id, submitted, availability: days.map(([date, slot]) => ({ date, slot })), voteDate: vote[0], voteSlot: vote[1],
});
const a = m("a", true, [["2026-12-05", "both"], ["2026-12-06", "night"]], ["2026-12-06", "night"]);
const b = m("b", true, [["2026-12-05", "night"], ["2026-12-06", "night"]], ["2026-12-06", "night"]);
const c = m("c", false, [["2026-12-05", "day"]], ["2026-12-05", "day"]);
const d = m("d", true, [["2026-12-05", "night"]], ["2026-12-05", "day"]); // 行ける日と合わない票

it("lets both cover day and night", () => {
  expect(covers("both", "day")).toBe(true);
  expect(covers("both", "night")).toBe(true);
  expect(covers("day", "night")).toBe(false);
  expect(covers("night", null)).toBe(true);
  expect(covers(null, "day")).toBe(false);
});
it("opens voting only while everyone has submitted", () => {
  expect(schedulePhase([])).toBe("collecting");
  expect(schedulePhase([a])).toBe("voting");
  expect(schedulePhase([a, c])).toBe("collecting");
});
it("counts only submitted members, both counting for day and night", () => {
  expect(countAvailable([a, b, c], "2026-12-05", "day")).toBe(1);
  expect(countAvailable([a, b, c], "2026-12-05", "night")).toBe(2);
  expect(countAvailable([a, b, c], "2026-12-05", null)).toBe(2);
});
it("marks a slot everyone submitted can make, with at least two people", () => {
  expect(isAllAvailable([a, b, c], "2026-12-05", "night")).toBe(true);
  expect(isAllAvailable([a, b, c], "2026-12-05", "day")).toBe(false);
  expect(isAllAvailable([a], "2026-12-05", "night")).toBe(false);
});
it("offers my own available slots in the range as vote candidates", () => {
  const me = m("me", true, [["2026-12-06", "both"], ["2026-12-05", "day"], ["2027-01-02", "day"]]);
  expect(voteCandidates(ev(), me)).toEqual([
    { date: "2026-12-05", part: "day" },
    { date: "2026-12-06", part: "day" },
    { date: "2026-12-06", part: "night" },
  ]);
  expect(voteCandidates(ev({ askTimeOfDay: false }), m("x", true, [["2026-12-06", "both"]]))).toEqual([
    { date: "2026-12-06", part: null },
  ]);
});
it("accepts a vote only for my own submitted slot", () => {
  expect(isVoteValid(ev(), a, "2026-12-05", "day")).toBe(true);
  expect(isVoteValid(ev(), b, "2026-12-05", "day")).toBe(false);
  expect(isVoteValid(ev(), c, "2026-12-05", "day")).toBe(false);
  expect(isVoteValid(ev(), a, "2026-12-05", null)).toBe(false);
  expect(isVoteValid(ev({ askTimeOfDay: false }), a, "2026-12-05", "day")).toBe(false);
  expect(isVoteValid(ev(), m("z", true, [["2027-01-02", "day"]]), "2027-01-02", "day")).toBe(false);
});
it("tallies only valid votes of submitted members", () => {
  expect(tallyVotes(ev(), [a, b, c, d])).toEqual([{ date: "2026-12-06", part: "night", voterIds: ["a", "b"] }]);
});
it("expires an event 30 days after it ends", () => {
  expect(isExpired(ev({ rangeEnd: "2026-11-01" }), "2026-12-01")).toBe(false);
  expect(isExpired(ev({ rangeEnd: "2026-11-01" }), "2026-12-02")).toBe(true);
  expect(expiryCutoff("2026-12-02")).toBe("2026-11-02");
});
```

```js
// eventInput.test.js（today = "2026-11-28"）
const form = (fields) => { const f = new FormData(); Object.entries(fields).forEach(([k, v]) => f.set(k, v)); return f; };
const ok = { title: " 忘年会 ", rangeStart: "2026-12-01", rangeEnd: "2026-12-31" };
// それぞれ parseEventForm(form(...), "2026-11-28") の結果
// ok → { data: { title: "忘年会", rangeStart: "2026-12-01", rangeEnd: "2026-12-31", askTimeOfDay: false } }
// { ...ok, askTimeOfDay: "on" } → data.askTimeOfDay が true
// { ...ok, rangeStart: "2026-11-28" } → data あり（今日は作れる）
// { ...ok, title: "  " } → { error: "タイトルを入力してください" }
// { ...ok, title: "あ".repeat(31) } → { error: "タイトルは30文字以内で入力してください" }
// { ...ok, rangeEnd: "" } → { error: "期間の開始日と終了日を入力してください" }
// { ...ok, rangeStart: "2026-11-27" } → { error: "開始日は今日以降にしてください" }
// { ...ok, rangeEnd: "2026-11-30" } → { error: "終了日は開始日以降にしてください" }
// { ...ok, rangeEnd: "2027-03-03" } → { error: "期間は3か月（92日）以内にしてください" }（12/1〜3/2 の92日は通る）
// checkNickname("") → { error: "ニックネームを入力してください" }
// checkNickname("あ".repeat(11)) → { error: "ニックネームは10文字以内で入力してください" }
// checkNickname("たくみ") → null
```

- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/lib/schedule.test.js src/lib/eventInput.test.js src/lib/dates.test.js`
Expected: FAIL（関数がない）

- [ ] **Step 3: 実装する**。`todayInJapan` は `now` に9時間足した日時の UTC の年月日を `toDateString` で返す。期間の日数は `daysBetween(start, end) + 1`
- [ ] **Step 4: 通ることを確かめる**（Step 2 と同じコマンドで PASS）。続けて `npm test` がすべて PASS
- [ ] **Step 5: Commit**

```bash
git add src/lib && git commit -m "add the schedule rules, vote tally, expiry and input checks"
```

---

### Task 3: 復帰用コードと「自分」の判定

**Files:**
- Create：`src/lib/guestCode.js`（＋`.test.js`）、`src/lib/memberSession.js`（＋`.test.js`）

**Interfaces:**
- Consumes：`keyedHash`、`prisma`
- Produces：
  - `guestCode.js`：`generateGuestCode() → "XXXXX-XXXXX"`、`formatGuestCode(normalized)`、`normalizeGuestCode(input) → string | null`、`hashGuestCode(normalized) → string`、`memberCookieName(eventId) → "m_<eventId>"`、`MEMBER_COOKIE_OPTIONS`（旅行アプリの `GUEST_COOKIE_OPTIONS` と同じ値）
  - `memberSession.js`（サーバー専用）：
    - `isRateLimited(kind) → Promise<boolean>`、`recordRateLimit(kind) → Promise<void>`。`kind` は `"code"`（15分・10回）・`"create"`（60分・10回）・`"join"`（60分・30回）
    - `issueCode(memberId) → Promise<string>`（見せる形のコード）
    - `findMemberByCode(normalized) → Promise<Member | null>`
    - `setMemberCookie(eventId, code)`、`clearMemberCookie(eventId)`、`readMemberCode(eventId) → Promise<string | null>`（見せる形）
    - `getMember(eventId) → Promise<Member | null>`（Cookie のコードで探し、`member.eventId === eventId` のときだけ返す）
    - `listBrowserEvents(today) → Promise<Array<{ token, title, rangeStart, rangeEnd, nickname }>>`（期限切れを除く、`createdAt` の新しい順、20件まで）
    - `verifyCode(raw) → Promise<{ ok: true, eventId, token, code } | { error }>`（失敗したら `recordRateLimit("code")`）

- [ ] **Step 1: テストを書く**。`guestCode.test.js` は travelproj の `guestCode.test.js` から、旧形式のハッシュと引き継ぎ用 Cookie のテストを除いて持ってくる。加えて：

```js
it("uses one cookie per event", () => {
  expect(memberCookieName("ev1")).toBe("m_ev1");
});
```

`memberSession.test.js` は、travelproj の `scheduleActions.test.js` の偽 `prisma`・偽 `next/headers`（`cookies()` に `get`・`set`・`delete`・`getAll`、`headers()` に `x-forwarded-for`）を土台にする。テスト：
  - `getMember returns the member only for the event in its cookie`：Cookie `m_ev1` に `ev2` のメンバーのコードを入れると `null`
  - `getMember returns null when the cookie's member has left`：ハッシュが DB にないコード → `null`
  - `listBrowserEvents skips expired events and stale cookies`：`rangeEnd: "2026-10-01"`（`today = "2026-11-28"`）の日程と、メンバーが消えた Cookie は出ず、残りが `createdAt` の新しい順
  - `verifyCode locks out after 10 misses in 15 minutes`：10回間違えたあと、正しいコードでも `{ error: "コードの入力を何度も間違えたため、しばらく受け付けられません。15分ほど待ってからお試しください" }`
  - `verifyCode reports an unknown code`：`{ error: "コードが見つかりません。入力した文字を確かめてください" }`
- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/lib/guestCode.test.js src/lib/memberSession.test.js`
Expected: FAIL（モジュールがない）

- [ ] **Step 3: 実装する**。travelproj の `guestCode.js`・`guestSession.js` をもとにする。`Participant` → `Member`、`project` → `event`、`GuestCodeAttempt` → `RateLimitHit`。旧形式のハッシュ・Google への引き継ぎ・`clearAllGuestCookies` は持ってこない。`listBrowserEvents` の期限切れの判定は Task 2 の `isExpired` を使う
- [ ] **Step 4: 通ることを確かめる**

Run: `npx vitest run src/lib/guestCode.test.js src/lib/memberSession.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib && git commit -m "add guest codes, the member cookie and rate limits"
```

---

### Task 4: 日程を作る・参加する・コードで戻る

**Files:**
- Create：`src/lib/events.js`、`src/app/actions.js`（＋`.test.js`）、`src/app/s/[token]/actions.js`（`joinEvent` だけ。本人の操作は Task 5 で足す）、`src/app/s/[token]/joinActions.test.js`、`src/app/g/[code]/route.js`

**Interfaces:**
- Consumes：Task 3 の `memberSession.js` すべて、Task 2 の `parseEventForm`・`checkNickname`・`expiryCutoff`・`isExpired`・`MAX_MEMBERS`、`todayInJapan`
- Produces：
  - `events.js`：`newEventToken() → string`（`randomBytes(18).toString("base64url")`）、`loadEventByToken(token, today) → Promise<Event & { members: (Member & { availability })[] } | null>`（期限切れは null。members は `createdAt` 順）、`loadEventById(eventId, today)`（同じ形。Task 5 の `requireMe` で使う）、`EVENT_NOT_FOUND = { error: "この日程は見つかりません。期限が過ぎて消えたか、リンクが間違っています" }`
  - `src/app/actions.js`：`createEvent(prevState, formData)`（成功で `/s/<token>` へ redirect）、`signInWithCode(prevState, formData)`（フォームの名前は `code`。成功で Cookie を保存して `/s/<token>` へ redirect）
  - `src/app/s/[token]/actions.js`：`joinEvent(token, prevState, formData)`（フォームの名前は `nickname`。成功で `/s/<token>?joined=1` へ redirect）
  - `/g/[code]`：成功で Cookie を付けて `/s/<token>` へ、失敗で `/?code=invalid` へ

- [ ] **Step 1: テストを書く**。偽 `prisma` は Task 3 のものに `event`・`member` の `create`・`count`・`findMany`・`deleteMany`（`rangeEnd: { lt }` を扱う）を足す。`next/navigation` の `redirect` は、URL を持った例外を投げる偽物にする。
  - `createEvent saves the event and opens its page`：`redirect` が `/s/<token>` で呼ばれ、`events` に1件、`token` が24文字
  - `createEvent returns the input error`：`parseEventForm` のエラーをそのまま返す（タイトル空で `{ error: "タイトルを入力してください" }`）
  - `createEvent removes expired events`：`rangeEnd: "2026-10-28"` の日程が消え、`"2026-10-29"` は残る（`today = "2026-11-28"`、`vi.setSystemTime(new Date("2026-11-28T03:00:00Z"))`）
  - `createEvent stops after 10 events an hour`：11件目は `{ error: "短い時間にたくさんの日程が作られたため、しばらく作れません。1時間ほど待ってからお試しください" }`
  - `joinEvent creates a member with a code cookie`：`members` に1件、Cookie `m_<eventId>` に10文字のコード、`redirect` が `/s/<token>?joined=1`
  - `joinEvent refuses the 31st member`：`{ error: "この日程は30人まで参加できます。これ以上は参加できません" }`
  - `joinEvent refuses an expired or unknown event`：`EVENT_NOT_FOUND`
  - `joinEvent stops after 30 joins an hour`：`{ error: "短い時間に何度も参加したため、しばらく参加できません。1時間ほど待ってからお試しください" }`
  - `signInWithCode opens the event of the code`：Cookie が保存され、`redirect` が `/s/<token>`
- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/app`
Expected: FAIL

- [ ] **Step 3: 実装する**。`createEvent` の順は「入力チェック → 回数の制限を見る → 記録する → 期限切れを `deleteMany({ where: { rangeEnd: { lt: expiryCutoff(today) } } })` → 作る → redirect」。`joinEvent` は「ニックネーム → 日程を `loadEventByToken` → 人数 → 回数の制限 → 作る → `issueCode` → `setMemberCookie` → redirect」。`/g/[code]/route.js` は travelproj の同じファイルをもとに、`verifyCode` の `token` へ移す
- [ ] **Step 4: 通ることを確かめる**

Run: `npx vitest run src/app`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src && git commit -m "create events, join them with a nickname and come back with a code"
```

---

### Task 5: 本人の操作（行ける日・提出・投票・設定）

**Files:**
- Modify：`src/app/s/[token]/actions.js`
- Create：`src/app/s/[token]/actions.test.js`

**Interfaces:**
- Consumes：`getMember`・`issueCode`・`setMemberCookie`・`clearMemberCookie`、`schedule.js`、`checkNickname`
- Produces（すべて `eventId` を受け取り、`{ ok: true } | { error }` を返す。最初に `getMember(eventId)`、なければ `NOT_MEMBER = { error: "この日程に参加していません。ページを読み込み直してください" }`。日程が期限切れなら `EVENT_NOT_FOUND`。成功したら `revalidatePath("/s/<token>")`）：
  - `setAvailability(eventId, date, slot | null)`：null で外す。時間帯なしの日程は `"both"` 以外を受け付けない。期間の外・形の違う日付は `INVALID_INPUT = { error: "入力内容を確認してください" }`
  - `replaceAvailability(eventId, entries: Array<{ date, slot }>)`：自分の行ける日をすべて置き換える（同じ確かめ方）
  - `submitAvailability(eventId)`：自分の票が `isVoteValid` を満たさなくなっていれば `voteDate`・`voteSlot` を null に
  - `unsubmitAvailability(eventId)`
  - `castVote(eventId, date, part | null)`、`clearVote(eventId)`
  - `renameMember(eventId, prevState, formData)`（フォームの名前は `nickname`）
  - `reissueCode(eventId)`：新しいコードを Cookie に保存し、`/s/<token>?reissued=1` へ redirect
  - `leaveEvent(eventId)`：自分を消し（行ける日はカスケードで消える）、Cookie を消して `/s/<token>` へ redirect

- [ ] **Step 1: テストを書く**。メンバー `a`・`b` の2人、日程は時間帯ありで 2026-12-01〜12-31。Cookie は `a` のもの。
  - `only changes my own availability`：`setAvailability(ev, "2026-12-05", "day")` で `a` に1件、`b` は変わらない
  - `refuses someone without the cookie`：Cookie なしで `NOT_MEMBER`
  - `refuses a member of another event`：別の日程の Cookie で `NOT_MEMBER`
  - `refuses changes after submitting`：提出後は `{ error: "提出済みです。変えるときは「修正する」を押してください" }`
  - `refuses dates outside the range and wrong slots`：`"2027-01-01"`、`"2026-12-05"` に `"morning"`、時間帯なしの日程で `"day"` → どれも `INVALID_INPUT`
  - `replaceAvailability swaps the whole list`：3件 → 1件に置き換わる
  - `castVote needs everyone submitted`：`b` が未提出なら `{ error: "全員が提出すると投票できます" }`
  - `castVote needs my own slot`：`a` の 12/05 が `"night"` のとき `castVote(ev, "2026-12-05", "day")` → `{ error: "自分が行ける日（時間帯）の中から選んでください" }`
  - `castVote and clearVote set and clear my vote`
  - `resubmitting drops a vote that no longer fits`：12/06 夜に投票 → 修正 → 12/06 を `"day"` に → 提出で `voteDate` が null
  - `resubmitting keeps a vote that still fits`
  - `renameMember checks the nickname`：11文字で `{ error: "ニックネームは10文字以内で入力してください" }`、`"はなこ"` で名前が変わる
  - `leaveEvent removes me and my cookie`：`members` から `a` が消え、`a` の `availability` も消え、Cookie が消える
  - `reissueCode invalidates the old code`：前のコードで `findMemberByCode` が null、新しいコードで `a`
- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/app/s`
Expected: FAIL

- [ ] **Step 3: 実装する**。共通の前置きを `requireMe(eventId) → { me, event } | { error }`（`loadEventById` と `getMember` を使う）として `actions.js` の中に1つ書く（`event` は members と availability 付き。`schedule.js` の関数にそのまま渡せる形）
- [ ] **Step 4: 通ることを確かめる**

Run: `npm test`
Expected: すべて PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/s && git commit -m "let members edit only their own availability, votes and settings"
```

---

### Task 6: 共通の部品とトップページ

**Files:**
- Create（コピーして直す）：`src/components/Modal.js`、`ConfirmDialog.js`、`GuestCodeForm.js`、`SiteHeader.js`、`SiteFooter.js`、`ui.js`、`icons.js`
- Create：`src/components/TravelAppPromo.js`、`src/components/SlotChip.js`、`src/app/CreateEventForm.js`、`src/app/page.js`（仮を置き換える）

**Interfaces:**
- Consumes：`createEvent`・`signInWithCode`、`listBrowserEvents`、`todayInJapan`、`SLOT_LABELS`
- Produces：
  - `<SlotChip slot={"day" | "night" | "both"} timeOfDay={boolean} size={"sm" | "md"} />`：塗りの丸に白い字。`timeOfDay` が false なら緑で「○」。`aria-label` は「昼」「夜」「両方」「行ける」
  - `<TravelAppPromo />`：spec 10章の見出し・本文・ボタン（`https://travel-app-xi-seven.vercel.app/`、`target="_blank" rel="noreferrer"`）。色は `travel`
  - `<GuestCodeForm action={signInWithCode} initialError? />`：旅行アプリのものから、送り先を props で受け取るように直す
  - `SiteFooter`：リンクは「利用規約・プライバシー」（`/terms`）と「ソースコード（GitHub）」（`https://github.com/MiyazakiTakumi-724/schedule-adjustment-app`）。「© 2026 日程調整アプリ（個人開発）」
  - `SiteHeader`：ロゴの文字を「日程調整アプリ」に。`GuideLink` は持ってこない

- [ ] **Step 1: 部品をコピーして直す**。色の名前は Task 1 のもの（`sky-ground` → `ground`、`pay` → `danger`）。旅行アプリ固有のことば（プロジェクト・幹事・旅行）を消す
- [ ] **Step 2: トップページを書く**（spec 5.1 の順）。`?code=invalid` なら、コードのフォームに「コードが見つかりません。入力した文字を確かめてください」を出す。`CreateEventForm` は `useActionState(createEvent)`。期間の入力は `type="date"`、`min` は今日。「昼・夜も聞く」はチェックボックス（名前 `askTimeOfDay`）
- [ ] **Step 3: 画面で確かめる**

Run: `preview_start({ name: "schedule-dev" })` で開き、幅375pxと1280pxで見る
Expected：
  - タイトルを空のまま「作る」→「タイトルを入力してください」
  - 正しく入れて「作る」→ `/s/<token>` に移る（中身はまだ仮でよい）
  - 間違ったコードで戻ろうとすると、エラーが出る
  - 旅行清算アプリの案内が、フッターの上に水色で出る
  - コンソールにエラーがない

- [ ] **Step 4: Commit**

```bash
git add src && git commit -m "add the top page, shared components and the travel app promo"
```

---

### Task 7: 日程ページ（概要・招待リンク・参加・コード・設定）

**Files:**
- Create：`src/app/s/[token]/page.js`、`not-found.js`、`ScheduleClient.js`、`EventSummary.js`、`InviteLinkBox.js`、`JoinForm.js`、`CodeSheet.js`、`MemberSettings.js`
- Create（コピーして直す）：`src/components/GuestCodePanel.js`

**Interfaces:**
- Consumes：`loadEventByToken`、`getMember`・`readMemberCode`、Task 5 の操作、`GuestCodeForm`、`TravelAppPromo`、`useConfirm`
- Produces：
  - `page.js` が client に渡す形：`event = { id, token, title, rangeStart, rangeEnd, askTimeOfDay }`、`members = [{ id, name, submitted, voteDate, voteSlot, availability: [{ date, slot }] }]`（`guestCodeHash` は渡さない）、`meId: string | null`、`sheet: { code, kind: "joined" | "reissued" } | null`（`?joined=1` か `?reissued=1` で、かつ自分のコードが Cookie にあるときだけ）
  - `<ScheduleClient event members meId sheet />`：Task 8 の3つの欄もここに並べる
  - `generateMetadata`：title「『<タイトル>』の日程調整 | 日程調整アプリ」、description「<期間>。行ける日を付けて、みんなで日程を探しましょう。」、`robots: { index: false, follow: false }`。見つからないときは title「日程が見つかりません | 日程調整アプリ」

- [ ] **Step 1: ページを書く**（spec 5.2 の 1〜4、7〜9）。見つからない・期限切れは `notFound()`。`not-found.js` は「この日程は見つかりません」と、期限が過ぎると消えることの説明、トップへのリンク
- [ ] **Step 2: `InviteLinkBox`**：`location.origin + "/s/" + token` を表示し、横に共有ボタン（`shareOrCopy({ title, text: "行ける日を付けてください", url })`）。結果の「コピーしました」などを2.5秒出す
- [ ] **Step 3: `CodeSheet`**：`GuestCodePanel` を `requireSave` で出す。見出しは `joined` なら「参加しました」、`reissued` なら「新しいコードを発行しました（前のコードは使えません）」。閉じたら `router.replace("/s/<token>")` でクエリを消す
- [ ] **Step 4: `MemberSettings`**：ニックネームの変更（`useActionState(renameMember.bind(null, event.id))`）、「コードを発行し直す」（確認シートのあと `reissueCode`）、「この日程から抜ける」（`danger` の確認シート：「この日程から抜けますか？」「あなたの行ける日と投票が消えます。元に戻せません。」→ `leaveEvent`）
- [ ] **Step 5: 画面で確かめる**（2つのブラウザのタブで、別々の人として）
  - タブ1で日程を作り、ニックネームで参加 → コードのシートが出る。コピーせずに閉じると一度だけ確認が出る。閉じたあと読み込み直してもシートは出ない（Review Focus 3）
  - タブ1の招待リンクをタブ2（シークレット）で開いて参加 → 2人目として出る
  - タブ2で「この日程から抜ける」→ 参加フォームに戻る。タブ2を読み込み直しても参加フォームのまま、トップの一覧にも出ない（Review Focus 1）
  - 専用リンク `/g/<コード>` を別のブラウザで開くと、その人として戻れる
  - LINE で送ったときのプレビュー用の `<meta property="og:title">` がページにある
- [ ] **Step 6: Commit**

```bash
git add src && git commit -m "add the schedule page with joining, the invite link, the code sheet and member settings"
```

---

### Task 8: 行ける日の入力・みんなの表・投票

**Files:**
- Create：`src/app/s/[token]/AvailabilityCalendar.js`、`EveryoneTable.js`、`VoteSection.js`
- Modify：`src/app/s/[token]/ScheduleClient.js`

**Interfaces:**
- Consumes：`schedule.js` すべて、`dates.js`（`eachDay`・`dayKind`・`holidayName`・`formatShortDate`・`parseDate`）、`SlotChip`、Task 5 の操作、`runServerAction`、`useAutoRefresh`
- Produces：
  - `ScheduleClient` が持つ楽観的な状態：`myAvailability`（`[{ date, slot }]`）・`mySubmitted`・`myVote`（`{ date, part } | null`）。表と投票には、自分の分をこれで置き換えた `members` を渡す
  - `<AvailabilityCalendar event availability locked onSet(date, slot | null) onReplace(entries) />`：travelproj の `ScheduleSection.js` の `MonthCalendars`・`QuickSelect` をもとにする
  - `<EveryoneTable event members meId />`
  - `<VoteSection event members me onVote(date, part) onClear() />`

- [ ] **Step 1: `AvailabilityCalendar`**（spec 5.3）。時間帯ありなら上に「昼／夜／両方」の切り替え（初期値「両方」）。日付を押したとき：何もない → 選んでいるものを付ける、同じもの → 外す、違うもの → 付け替える。「全部」「土日祝だけ」「全部外す」は今選んでいるもので `onReplace`。日付の数字の文字色は土曜＝青・日曜祝日＝赤（値は `slot-night`・`slot-day` と同じでよい。塗りではなく字なので形で区別できる）、付いた日は数字の下に `SlotChip`（sm）。祝日名は小さく出す
- [ ] **Step 2: 提出・修正**：未提出なら「行ける日を提出する」（1日もなければ確認シート「行ける日が1日も付いていません」「このまま提出しますか？」）。提出済みなら「提出済み」と「修正する」
- [ ] **Step 3: `EveryoneTable`**（spec 5.4）。行が日付、列が提出したメンバー（`createdAt` 順、自分の列は名前の下に「あなた」）。日付の列（左）と人数の列（右）は `sticky`。人数は時間帯ありなら「昼 2・夜 3」、なしなら「3」。`isAllAvailable` の行（または時間帯）は背景を `line-soft` にして ★ を付ける。上に「まだ提出していない人：〇〇、△△」。「行ける人がいない日を隠す」のチェック（初期値オフ）
- [ ] **Step 4: `VoteSection`**（spec 6.3）。`schedulePhase` が `"collecting"` なら「〇〇さん、△△さんが提出すると投票できます」。`"voting"` なら、自分が提出済みのとき `voteCandidates` を並べ、それぞれに `countAvailable` の人数・`tallyVotes` の票数と名前。自分の票には ✓。押すと投票、自分の票をもう一度押すと取り消し。いちばん票が多い候補（同数ならすべて）を目立たせる。下に「投票は気持ちを伝えるだけで、日程は決まりません。」。時間帯ありの候補の名前は「12/6(土) 夜」
- [ ] **Step 5: 楽観的更新と読み直し**：操作は `startTransition` の中で楽観的に反映してから `runServerAction`。失敗したらエラーを画面の上に出す（楽観的な値は自然に戻る）。`useAutoRefresh({ paused: isPending })`
- [ ] **Step 6: 画面で確かめる**（時間帯ありの日程、2つのタブ）
  - 「夜」を選んで12/5を押す → 青い「夜」が付く。もう一度押すと外れる。「両方」に替えて押すと緑の「両」になる
  - 「土日祝だけ」→ 土日と祝日だけに付く
  - タブ1だけ提出 → 投票の欄に「（タブ2の名前）さんが提出すると投票できます」。タブ2も提出 → 両方のタブで投票できる（20秒以内に、または画面に戻ったときに反映）
  - タブ2で「修正する」→ タブ1の投票の欄が閉じ、再提出で票が残って見える
  - 時間帯なしの日程も作り、緑の「○」だけになることを見る
  - 期間92日・メンバー10人ほどにして、幅375pxで表を横に流しても日付と人数の列が動かない（Review Focus 5）
  - 押した直後に読み直しが走っても、表示が古い値に一瞬戻らない（Review Focus 2）
  - 色の差：赤・青・緑の塗りと白い字の差が 4.5:1 以上（`javascript_tool` で計算した色を確かめる）
- [ ] **Step 7: Commit**

```bash
git add src && git commit -m "add the availability calendar, the everyone table and voting"
```

---

### Task 9: 利用規約・アイコン・プレビュー画像・README・最後の確認

**Files:**
- Create：`src/app/terms/page.js`、`src/components/LegalPage.js`（コピー）、`src/app/icon.svg`、`src/app/opengraph-image.js`、`src/app/not-found.js`、`src/app/error.js`（コピー）、`README.md`

**Interfaces:**
- Consumes：`LegalPage`（travelproj）

- [ ] **Step 1: `/terms`**：spec 5.5 の内容を `LegalPage` で書く。問い合わせ先は travelproj の `src/app/privacy/page.js` と同じもの。最終更新日は 2026-11-28
- [ ] **Step 2: アイコンとプレビュー画像**：`icon.svg` は緑の丸にカレンダーの線画。`opengraph-image.js` は `next/og` の `ImageResponse`（1200×630）で、緑の地に「日程調整アプリ」と「みんなの行ける日を、ログインなしで」。日本語のフォントは Google Fonts の `text=` で必要な字だけ取り寄せる（取れなければ字なしの図だけにしてビルドを止めない）
- [ ] **Step 3: README**：travelproj の README と同じ章立て（画面・主な機能・使用技術・工夫した点・ローカルでの起動方法・デプロイ・ディレクトリ構成）。画面のスクリーンショットは `docs/` に置く（幅375pxで撮る）。デプロイの章：Vercel の Build Command は `npx prisma migrate deploy && npm run build`、環境変数は `DATABASE_URL`（Neon）と `APP_SECRET`、`vercel.json` で `sin1`
- [ ] **Step 4: 全体を確かめる**

Run: `npm run lint`、`npm test`、`npm run build`
Expected: すべて成功

画面：トップ → 作る → 参加 → 行ける日 → 提出 → 投票 → 抜ける、を幅375pxで一通り。`/terms` がフッターから開ける。存在しない `/s/xxx` で見つからない画面

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "add the terms page, icons, the preview image and the README"
```

---

## この計画の外（本人と一緒にやること）

- GitHub への push（頼まれたときだけ）
- Neon のプロジェクト作成と、Vercel のプロジェクト作成・環境変数の設定・デプロイ（どちらも本人のアカウントが要る）
