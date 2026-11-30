import { ImageResponse } from "next/og";

// リンクを LINE などで送ったときのプレビュー画像（1200×630）。ビルドのときに1回だけ作る
export const alt = "日程調整アプリ：みんなの行ける日を、ログインなしで";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TITLE = "日程調整アプリ";
const SUBTITLE = "みんなの行ける日を、ログインなしで";

// 日本語のフォントは、画像に使う字だけを Google Fonts から取り寄せる（全部だと大きすぎる）。
// 取れなかったときは null を返し、字なしの図だけの画像にする（ビルドを止めない）
async function loadFont(text) {
  try {
    const cssRes = await fetch(`https://fonts.googleapis.com/css2?family=M+PLUS+1:wght@800&text=${encodeURIComponent(text)}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const fontRes = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

// 昼・夜・両方の3色の丸を並べた、小さなカレンダーの絵
function CalendarMark() {
  const colors = ["#C8382B", "#2563C9", "#1F7A3D"];
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 220, height: 200, borderRadius: 28, border: "10px solid #0F766E", background: "#FBFEFC", overflow: "hidden" }}>
      <div style={{ display: "flex", height: 44, background: "#0F766E" }} />
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", gap: 18 }}>
        {colors.map((color) => (
          <div key={color} style={{ display: "flex", width: 40, height: 40, borderRadius: 20, background: color }} />
        ))}
      </div>
    </div>
  );
}

export default async function Image() {
  const font = await loadFont(TITLE + SUBTITLE);

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", gap: 64, background: "#E7F5EE" }}>
        <CalendarMark />
        {font && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20, fontFamily: "M PLUS 1" }}>
            <div style={{ fontSize: 88, color: "#10372B" }}>{TITLE}</div>
            <div style={{ fontSize: 40, color: "#0F766E" }}>{SUBTITLE}</div>
          </div>
        )}
      </div>
    ),
    { ...size, fonts: font ? [{ name: "M PLUS 1", data: font, style: "normal", weight: 800 }] : [] }
  );
}
