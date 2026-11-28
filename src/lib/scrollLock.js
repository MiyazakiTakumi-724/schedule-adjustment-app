// シートを開いている間、後ろの画面がスクロールしないようにする。
// シートの上に確認のシートを重ねることがあるので、開いている数を数え、最後の1つが閉じたときに元へ戻す。
// （それぞれが「開いたときの値」を覚えて戻すやり方だと、2つが同時に閉じたときに hidden が残り、画面がスクロールできなくなる）
let locks = 0;
let original = "";

export function lockBodyScroll(style = document.body.style) {
  if (locks === 0) {
    original = style.overflow;
    style.overflow = "hidden";
  }
  locks += 1;

  let released = false;
  return function unlock() {
    if (released) return;
    released = true;
    locks -= 1;
    if (locks === 0) style.overflow = original;
  };
}
