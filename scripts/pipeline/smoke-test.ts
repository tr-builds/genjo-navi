/**
 * 無料運用前の動作確認スモークテスト。
 * Gemini API への疎通と認証だけを確認する（最小プロンプト・無料枠で十分）。
 */
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { complete, currentProvider } from "./lib/llm";

async function main() {
  console.log("Provider:", currentProvider());
  console.log("Calling LLM with a tiny prompt...");
  const start = Date.now();
  const res = await complete(
    "あなたは挨拶を返すボットです。",
    "「こんにちは」と1行で返してください。",
    { effort: "low", maxTokens: 100 },
  );
  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  console.log(`✅ ${res.provider}/${res.model} (${elapsed}s) in:${res.inputTokens} out:${res.outputTokens}`);
  console.log(`返答: ${res.text}`);
}

main().catch((e) => {
  console.error("❌", e.message);
  process.exit(1);
});
