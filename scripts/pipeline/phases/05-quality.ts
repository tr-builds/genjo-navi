/**
 * Phase 5: 5エージェント並列品質採点。
 *
 * 元仕様 §Phase 5 を 5 つの独立した Claude セッションに分け、Promise.all で並列に投げる。
 * 各エージェント = 10項目 × 2点 = 20点満点。
 *
 * 合計 95 点未満なら、最低スコアエージェントの failedCriteria を Claude に渡して
 * MDX を修正 → 該当エージェントだけ再採点（他のスコアは保持）。最大 maxQualityLoops 回。
 *
 * 採点はモデルに「JSONだけ」を返させる軽い呼び出しで thinking は無効。
 * 修正生成のみ effort: high の重い呼び出しを使う。
 */

import * as fs from "node:fs/promises";

import { complete, extractJson } from "../lib/llm";
import { persistPhaseOutput, RunLogger } from "../lib/log";
import type {
  AgentName,
  AgentScore,
  KeywordPlan,
  QualityReport,
  RunContext,
  WrittenArticle,
} from "../lib/types";

const PHASE_TAG = "phase-5";

/* ==========================================================================
   エージェント定義
   ========================================================================== */

type AgentDef = {
  name: AgentName;
  label: string;
  /** 10 項目（各 2 点満点） */
  criteria: string[];
  /** 評価視点の前置き */
  perspective: string;
};

const AGENTS: AgentDef[] = [
  {
    name: "design",
    label: "デザインエージェント（ビジュアル・フォーマット）",
    perspective:
      "MDX のレンダリング後の見た目・読みやすさ・フォーマット整合を評価する。",
    criteria: [
      "H2 構成が目次に対応し、各 H2 冒頭に 1〜3 文のリード文がある",
      "テーブルのヘッダーとセルがあり、構造が崩れていない",
      "CTA（/quote への誘導）が本文中に2箇所以上ある",
      "段落が3行以内・150字以内に収まっており、読みやすい",
      "テキスト強調（**太字**）が10〜20箇所、核心フレーズに限定して使われている",
      "箇条書きの前後にリード文があり、3連続箇条書きになっていない",
      "コードブロックや表が崩れずに表示できる形式になっている",
      "画像参照（![alt](path)）に alt が設定されているか、または画像参照がない",
      "見出しレベル（H2/H3）の入れ子が論理的で飛びがない",
      "全体のフォーマット（リスト/見出し/段落の使い分け）が統一されている",
    ],
  },
  {
    name: "seo",
    label: "SEO エージェント",
    perspective:
      "検索エンジン（Google）と LLM（AI Overview）の両方からの評価を考慮し、SEO 観点で評価する。",
    criteria: [
      "frontmatter title にメインKWが自然に含まれ、32字以内である",
      "frontmatter description が 120 字以内で検索意図を満たしている",
      "本文が 5,000 字以上ある",
      "各 H2 冒頭に1文結論（GEO 対応）があり、AI Overview に引用されやすい構造",
      "外部リンクが権威ソース（国交省ガイドライン等）に1件以上設定されている",
      "E-E-A-T 要素（提携8社の取材データ・編集部の見解・具体的数値）が含まれている",
      "FAQ セクションが frontmatter に5問前後ある",
      "内部リンクが3本以上ある",
      "メインKWの検索意図と記事構成が一致している",
      "独自ファクト（提携業者の事例・編集部の率直な見解）が3箇所以上ある",
    ],
  },
  {
    name: "editor",
    label: "編集者エージェント（文体・品質）",
    perspective:
      "プロの編集者として、文体・リズム・AI 感の有無を厳格にチェックする。",
    criteria: [
      "「〜していきましょう」「〜することができます」「いかがでしたでしょうか」等の AI 典型表現が一切ない",
      "「以下のような」「以下のポイント」「重要なポイントは」等の定型句が乱用されていない",
      "リード文が2〜3文で簡潔",
      "一人称の体験談・観察が2箇所以上ある",
      "外部引用がインラインで自然に組み込まれている（不自然な blockquote 連発がない）",
      "専門用語が初出時に平易に説明されている",
      "1文 50 字以下が基本で、段落 3 行以内が守られている",
      "文末パターン（です/ます/でしょう/体言止め）にバリエーションがある",
      "体言止めが 2〜3 箇所ある",
      "結論ファースト（冒頭 200 字に要点）の構成になっている",
    ],
  },
  {
    name: "expert",
    label: "技術専門家エージェント（不動産・原状回復）",
    perspective:
      "不動産・原状回復・B工事の専門家として、技術的・法務的な正確性を評価する。",
    criteria: [
      "原状回復の法的論点（善管注意義務・経年劣化・特約の有効性）が正確に説明されている",
      "B工事・C工事・A工事の区分説明が誤っていない",
      "数値・相場感が業界の実情に近い（明らかにおかしい数字がない）",
      "国交省ガイドラインの引用が正確",
      "提携8社の業者特性が事実と齟齬がない（無理な賞賛・誇張がない）",
      "法的判断を要する論点で「弁護士に相談を」と適切に退避している",
      "原状回復の手順・時系列が現場感覚と合っている",
      "オフィス賃貸特有の事情（解約予告6ヶ月等）が反映されている",
      "「絶対」「100%」のような断定的表現がない",
      "不確実な情報に「公式サイトをご確認ください」等の退避がある",
    ],
  },
  {
    name: "persona",
    label: "ペルソナエージェント（中小企業の総務担当者）",
    perspective:
      "ペルソナ: 35〜50歳、従業員30-100名の中小〜中堅企業の総務担当者、原状回復は数年〜十数年に一度の業務。読者の立場で評価する。",
    criteria: [
      "リード文を読んで「自分の悩みに答えてくれそう」と感じる",
      "専門用語が初出時に説明されており、置いていかれない",
      "各 H2 の結論を読むだけで得られるものが分かる",
      "事例が「自分でも再現できそう」と感じられる具体性がある",
      "「まず何から始めればいいか」が明確",
      "段落が長すぎず、スクロールしながら読み続けられる",
      "表が単体で意味が完結しており、本文を読み戻す必要がない",
      "FAQ が実際に総務担当者が抱く疑問とフィットしている",
      "CTA が「申し込みたくなる」文脈で提示されている",
      "読後に「次に何をすればいいか」が明確",
    ],
  },
];

/* ==========================================================================
   メインフロー
   ========================================================================== */

export async function runPhase5(
  ctx: RunContext,
  plan: KeywordPlan,
  written: WrittenArticle,
  logger: RunLogger,
): Promise<QualityReport> {
  const threshold = ctx.options.qualityThreshold;
  const maxLoops = ctx.options.maxQualityLoops;

  let mdx = await fs.readFile(written.mdxPath, "utf-8");

  logger.info(`5エージェント並列採点 開始（合格点: ${threshold}）`, { phase: PHASE_TAG });

  // 初回: 5エージェント並列
  const scores = await scoreAll(mdx, plan, logger);
  let total = sum(scores);
  let loops = 0;

  while (total < threshold && loops < maxLoops) {
    loops++;
    const worst = pickWorstAgent(scores);
    logger.warn(
      `合計 ${total}/100 < ${threshold}。worst=${worst.agent}(${worst.total}/20) を修正ループ ${loops}/${maxLoops}`,
      { phase: PHASE_TAG },
    );

    mdx = await reviseMdx(mdx, worst, plan, logger);
    await fs.writeFile(written.mdxPath, mdx, "utf-8");

    // worst のみ再採点
    const reScored = await scoreSingle(AGENTS.find((a) => a.name === worst.agent)!, mdx);
    scores[worst.agent] = reScored;
    total = sum(scores);
    logger.info(`再採点後 ${worst.agent}: ${reScored.total}/20、合計 ${total}/100`, {
      phase: PHASE_TAG,
    });
  }

  const passes = total >= threshold;
  const remainingIssues: string[] = [];
  for (const a of Object.values(scores)) {
    for (const c of a.failedCriteria) remainingIssues.push(`[${a.agent}] ${c}`);
  }

  const report: QualityReport = {
    scores,
    total,
    passes,
    loops,
    remainingIssues,
  };
  persistPhaseOutput(ctx, 5, report);

  if (passes) {
    logger.info(`✅ 品質合格 ${total}/100（loops=${loops}）`, { phase: PHASE_TAG });
  } else {
    logger.warn(`⚠️ 品質未達 ${total}/100。要手動レビュー`, {
      phase: PHASE_TAG,
      data: { remainingIssues },
    });
  }
  return report;
}

/* ==========================================================================
   採点
   ========================================================================== */

async function scoreAll(
  mdx: string,
  plan: KeywordPlan,
  logger: RunLogger,
): Promise<Record<AgentName, AgentScore>> {
  const settled = await Promise.allSettled(AGENTS.map((a) => scoreSingle(a, mdx)));
  const out = {} as Record<AgentName, AgentScore>;
  AGENTS.forEach((agent, i) => {
    const r = settled[i];
    if (r.status === "fulfilled") {
      out[agent.name] = r.value;
      logger.info(`  ${agent.name}: ${r.value.total}/20`, { phase: PHASE_TAG });
    } else {
      logger.error(`  ${agent.name} 採点失敗: ${r.reason}`, { phase: PHASE_TAG });
      out[agent.name] = {
        agent: agent.name,
        total: 0,
        details: agent.criteria.map((c) => ({ criterion: c, score: 0 as const })),
        failedCriteria: agent.criteria,
      };
    }
  });
  void plan;
  return out;
}

async function scoreSingle(agent: AgentDef, mdx: string): Promise<AgentScore> {
  const system = `あなたは「${agent.label}」です。${agent.perspective}
与えられた MDX 記事を、以下の10項目で2値採点します。各項目を「合格(2点) / 不合格(0点)」で判定し、合計を算出してください。
判定はやや厳しめに。曖昧な場合は不合格寄りに倒します。

# 採点項目（10項目 × 2点 = 20点満点）
${agent.criteria.map((c, i) => `${i + 1}. ${c}`).join("\n")}

# 出力フォーマット
次の JSON だけを出力してください（説明文・前置き・コードフェンス不要）:
{"total": <0-20>, "details": [{"criterion": "...", "score": 0 or 2, "comment": "..."}]}`;

  const user = `# 採点対象 MDX\n\n${mdx}`;

  const { text } = await complete(system, user, {
    maxTokens: 3000,
    cacheSystem: false,
    effort: "low",
  });

  const parsed = extractJson<{
    total: number;
    details: Array<{ criterion: string; score: number; comment?: string }>;
  }>(text);

  // sanitize
  const details = parsed.details.map((d) => ({
    criterion: d.criterion,
    score: (d.score >= 2 ? 2 : 0) as 0 | 2,
    comment: d.comment,
  }));
  const total = details.reduce((s, d) => s + d.score, 0);

  return {
    agent: agent.name,
    total,
    details,
    failedCriteria: details.filter((d) => d.score === 0).map((d) => d.criterion),
  };
}

/* ==========================================================================
   修正ループ
   ========================================================================== */

async function reviseMdx(
  mdx: string,
  worst: AgentScore,
  plan: KeywordPlan,
  logger: RunLogger,
): Promise<string> {
  const agent = AGENTS.find((a) => a.name === worst.agent)!;
  const system = `あなたは原状回復ナビのプロライターです。指摘された不合格項目を解消するように MDX を修正してください。
frontmatter は変更しないこと（タイトル・スラッグ・公開日等は維持）。
本文構造は保ちつつ、指摘箇所だけをピンポイントで書き換えてください。
完全な MDX を返してください（前置き・コードフェンス不要）。`;

  const user = `# キーワード: ${plan.keyword}

# 「${agent.label}」が不合格と判定した項目（${worst.failedCriteria.length}件）

${worst.failedCriteria.map((c, i) => `${i + 1}. ${c}`).join("\n")}

# 詳細コメント

${worst.details
    .filter((d) => d.score === 0 && d.comment)
    .map((d) => `- ${d.criterion}\n  → ${d.comment}`)
    .join("\n")}

# 現在の MDX

${mdx}`;

  const targetChars = 6000; // 修正は元文字数を維持
  const maxTokens = Math.min(64000, Math.max(8000, targetChars * 3));
  logger.debug(`修正生成 (worst=${worst.agent})`, { phase: PHASE_TAG });

  const { text } = await complete(system, user, {
    maxTokens,
    cacheSystem: false,
    effort: "high",
    thinking: true,
  });
  return text;
}

/* ==========================================================================
   ヘルパ
   ========================================================================== */

function sum(scores: Record<AgentName, AgentScore>): number {
  return Object.values(scores).reduce((s, a) => s + a.total, 0);
}

function pickWorstAgent(scores: Record<AgentName, AgentScore>): AgentScore {
  return Object.values(scores).reduce((worst, cur) =>
    cur.total < worst.total ? cur : worst,
  );
}
