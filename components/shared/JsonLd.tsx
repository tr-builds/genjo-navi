/**
 * 任意の構造化データを <script type="application/ld+json"> として埋め込む
 * サーバーコンポーネント。data が null/undefined のときは何も描画しない。
 */
export function JsonLd({ data }: { data: unknown }) {
  if (data == null) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
