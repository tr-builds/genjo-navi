/**
 * AI 感のある定型表現を機械的に検出する。
 *
 * `.cursor/rules/article-tone.md` の §2「絶対NG」§8「最終チェック」と
 * 元仕様 §6「AI感排除7項目」を統合した NG 表現リスト。
 *
 * Phase 4（執筆）の終端で本文を grep し、ヒットがあれば Claude に修正させる
 * フィードバックループに使う。
 */

export type ToneCheckResult = {
  /** 表現 → 出現回数 */
  hits: Record<string, number>;
  /** 1つでもヒットがあれば false */
  ok: boolean;
  /** Claude にフィードバックする整形文字列（修正指示用） */
  summary: string;
};

/** §2 絶対NG（出現したら即修正） */
const HARD_NG = [
  "していきましょう",
  "していきます",
  "することができます",
  "以下のような",
  "以下のポイント",
  "重要なポイントは",
  "いかがでしたでしょうか",
  "と言えるでしょう",
  "と考えられます",
  "について見ていきましょう",
  "ぜひ",
  "したいと思います",
  "これにより",
];

/** §8 最終チェックで「乱用禁止」とされたもの（4回以上で警告） */
const SOFT_NG = [
  { word: "重要です", limit: 3 },
  { word: "おすすめします", limit: 1 },
  { word: "検討することをおすすめします", limit: 0 },
];

export function checkArticleTone(body: string): ToneCheckResult {
  const hits: Record<string, number> = {};

  for (const word of HARD_NG) {
    const count = countOccurrences(body, word);
    if (count > 0) hits[word] = count;
  }

  for (const { word, limit } of SOFT_NG) {
    const count = countOccurrences(body, word);
    if (count > limit) hits[`${word}(>${limit})`] = count;
  }

  const ok = Object.keys(hits).length === 0;
  const summary = ok
    ? "AI トーンチェック: クリア"
    : "AI トーンチェック NG: " +
      Object.entries(hits)
        .map(([w, c]) => `${w}(${c}回)`)
        .join(", ");

  return { hits, ok, summary };
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let from = 0;
  while (true) {
    const idx = haystack.indexOf(needle, from);
    if (idx < 0) break;
    count++;
    from = idx + needle.length;
  }
  return count;
}

/**
 * 修正指示プロンプト用の人間可読なフィードバック。
 * Phase 4 の修正ループで Claude にこれを渡す。
 */
export function buildToneFixInstructions(result: ToneCheckResult): string {
  if (result.ok) return "";
  const lines = [
    "以下の AI 典型表現が本文中に検出されました。意味を保ったまま、より自然な日本語に書き換えてください。",
    "",
    ...Object.entries(result.hits).map(([w, c]) => `- 「${w}」: ${c}回`),
    "",
    "書き換え方針:",
    "- 「〜していきましょう」「〜していきます」→ 「〜します」「〜してください」など簡潔に",
    "- 「以下のような」→ 具体的に列挙、または「次の3つ」のように個数を明示",
    "- 「重要です」が3回以上 → 具体的アクションを書く（『相見積もりを取りましょう』のように）",
    "- 「これにより」→ 完全削除し、因果関係を別表現で書く",
    "- 「ぜひ」→ 削除、または「まず」「最初に」のような具体時系列に置換",
    "- frontmatter は変更しないこと",
  ];
  return lines.join("\n");
}
