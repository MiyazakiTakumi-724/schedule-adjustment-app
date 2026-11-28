export const SAVE_FAILED = "保存できませんでした。通信状況を確認して、もう一度お試しください。";

// Server Action を呼び、成功なら { ok: true }、失敗なら { error } を返す。
// 通信が切れて例外になった場合や、何も返ってこなかった場合も失敗として扱う
export async function runServerAction(action) {
  try {
    const result = await action();
    if (result?.ok) return result;
    return { error: result?.error ?? SAVE_FAILED };
  } catch {
    return { error: SAVE_FAILED };
  }
}

// redirect() で画面を移すときに Next.js が投げる印。握りつぶさずに、そのまま Next.js に任せる
const isRedirect = (error) => typeof error?.digest === "string" && error.digest.startsWith("NEXT_REDIRECT");

// フォームの送信用。成功するとサーバーが redirect で画面を移すので、戻り値はエラーのときだけ使う。
// 通信が切れた・サーバーで問題が起きたときも、エラー画面にせず { error } を返して、入力した内容を残す
export async function submitServerAction(action) {
  try {
    return (await action()) ?? null;
  } catch (error) {
    if (isRedirect(error)) throw error;
    return { error: SAVE_FAILED };
  }
}
