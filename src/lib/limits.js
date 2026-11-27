// 入力値の上限。サーバー側のチェックと、入力欄の maxLength の両方で使う
export const LIMITS = {
  title: 30,
  nickname: 10, // 表で読みやすい長さ
};

// 文字数が上限以内か（絵文字なども1文字として数える）
export function isWithinLength(text, max) {
  return [...(text ?? "")].length <= max;
}
