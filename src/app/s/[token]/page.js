// 仮の日程ページ（Task 7 で作り直す）
export default async function SchedulePage({ params }) {
  const { token } = await params;
  return <main className="p-8">日程ページ（{token}）</main>;
}
