import "./globals.css";

// 和文フォントは next/font だと全サブセットをビルド時に取得して重いので、
// Google Fonts のスタイルシートから必要な文字範囲だけブラウザに読ませる
const fontsHref =
  "https://fonts.googleapis.com/css2?family=M+PLUS+1:wght@700;800&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&display=swap";

// リンクのプレビュー用の画像などを、本番の URL で出す（Vercel では本番の URL が環境変数で渡される）
const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3010";

const description = "飲み会などの日程を、ログインなしでみんなの行ける日から探せる日程調整アプリ";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: "日程調整アプリ",
  description,
  // リンクを LINE などで送ったときのプレビュー
  openGraph: {
    title: "日程調整アプリ",
    description,
    siteName: "日程調整アプリ",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport = {
  themeColor: "#E7F5EE",
  // iPhone の切り欠きやホームバーの位置まで画面を使い、重なる部分は env(safe-area-inset-*) で避ける
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ja" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={fontsHref} />
      </head>
      <body className="min-h-full flex flex-col bg-ground text-ink">{children}</body>
    </html>
  );
}
