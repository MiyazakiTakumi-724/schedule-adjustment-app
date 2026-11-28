import { describe, expect, it } from "vitest";
import { runServerAction, SAVE_FAILED, submitServerAction } from "./runServerAction";

describe("runServerAction", () => {
  it("成功したらそのまま返す", async () => {
    expect(await runServerAction(async () => ({ ok: true }))).toEqual({ ok: true });
  });

  it("サーバーが返したエラーメッセージを返す", async () => {
    expect(await runServerAction(async () => ({ error: "入力内容を確認してください" }))).toEqual({
      error: "入力内容を確認してください",
    });
  });

  it("通信エラーで例外になったら、保存できなかったと返す", async () => {
    expect(await runServerAction(async () => { throw new Error("network"); })).toEqual({ error: SAVE_FAILED });
  });

  it("何も返ってこなかったときも失敗として扱う", async () => {
    expect(await runServerAction(async () => undefined)).toEqual({ error: SAVE_FAILED });
  });
});

// フォームの送信用（成功すると、サーバーが redirect で画面を移す）
describe("submitServerAction", () => {
  it("returns what the action returned", async () => {
    expect(await submitServerAction(async () => ({ error: "タイトルを入力してください" }))).toEqual({
      error: "タイトルを入力してください",
    });
  });

  it("turns a failure into the save-failed message instead of throwing", async () => {
    expect(await submitServerAction(async () => { throw new Error("db down"); })).toEqual({ error: SAVE_FAILED });
  });

  it("lets Next.js handle a redirect", async () => {
    const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/s/abc;307;" });
    await expect(submitServerAction(async () => { throw redirect; })).rejects.toBe(redirect);
  });
});
