import { describe, expect, it } from "vitest";
import { lockBodyScroll } from "./scrollLock";

// 本物の document.body.style の代わり
const fakeStyle = (overflow = "") => ({ overflow });

describe("lockBodyScroll", () => {
  it("stops scrolling while locked and puts back the original value", () => {
    const style = fakeStyle("auto");
    const unlock = lockBodyScroll(style);
    expect(style.overflow).toBe("hidden");
    unlock();
    expect(style.overflow).toBe("auto");
  });

  it("scrolls again when two sheets close in either order", () => {
    // シートの上に確認のシートを重ね、先に下のシートが閉じる（同時に閉じたときの React の順番）
    const style = fakeStyle();
    const unlockSheet = lockBodyScroll(style);
    const unlockConfirm = lockBodyScroll(style);
    unlockSheet();
    expect(style.overflow).toBe("hidden");
    unlockConfirm();
    expect(style.overflow).toBe("");

    const unlockA = lockBodyScroll(style);
    const unlockB = lockBodyScroll(style);
    unlockB();
    unlockA();
    expect(style.overflow).toBe("");
  });

  it("ignores a second unlock of the same lock", () => {
    const style = fakeStyle();
    const unlockSheet = lockBodyScroll(style);
    const unlockConfirm = lockBodyScroll(style);
    unlockConfirm();
    unlockConfirm();
    expect(style.overflow).toBe("hidden");
    unlockSheet();
    expect(style.overflow).toBe("");
  });
});
