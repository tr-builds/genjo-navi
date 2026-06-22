/**
 * Google Sheets API ラッパ（Phase 7 用）。
 *
 * 鍵未配置の段階では no-op で OK 扱い、ローカル JSONL に保存して fall-through。
 * 鍵が来たら `googleapis` パッケージを `npm install googleapis` してから
 * このファイルの動的 import を有効化する。
 */

import * as fs from "node:fs";
import * as path from "node:path";

export type AppendRowResult = { ok: boolean; reason?: string };

export type ArticleLogRow = {
  articleNo: number;
  date: string;
  keyword: string;
  title: string;
  url: string;
  category: string;
  qualityScore: number;
  status: string;
  commitSha?: string;
};

/** 「記事作成ログ」タブに1行追加。鍵未設定なら JSONL にフォールバック保存。 */
export async function appendArticleLog(opts: {
  rootDir: string;
  runDir: string;
  row: ArticleLogRow;
}): Promise<AppendRowResult> {
  const credPath = process.env.GOOGLE_SHEETS_CREDENTIALS_PATH;
  const sheetId = process.env.PIPELINE_SHEET_ID;

  if (!credPath || !sheetId) {
    saveFallback(opts.runDir, "article-log", opts.row);
    return { ok: false, reason: "credentials_or_sheet_id_missing_fallback_to_jsonl" };
  }

  if (!fs.existsSync(path.resolve(opts.rootDir, credPath))) {
    saveFallback(opts.runDir, "article-log", opts.row);
    return { ok: false, reason: `credentials_file_not_found:${credPath}` };
  }

  // googleapis が install されていない場合のフォールバック。
  // 型は any にする（パッケージ未インストール時に tsc が失敗しないため）。
  // 実 install 後は googleapis の型を享受できる構造で問題ない。
  let google: { auth: { GoogleAuth: new (opts: unknown) => unknown }; sheets: (opts: unknown) => { spreadsheets: { values: { append: (req: unknown) => Promise<unknown> } } } };
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google = ((await import("googleapis" as never)) as any).google;
  } catch {
    saveFallback(opts.runDir, "article-log", opts.row);
    return {
      ok: false,
      reason: "googleapis_package_not_installed (run: npm install googleapis)",
    };
  }

  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: path.resolve(opts.rootDir, credPath),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    const sheets = google.sheets({ version: "v4", auth });

    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: "記事作成ログ!A:L",
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [
          [
            opts.row.articleNo,
            opts.row.date,
            opts.row.keyword,
            opts.row.title,
            opts.row.url,
            opts.row.category,
            "",
            0,
            opts.row.qualityScore,
            opts.row.status,
            opts.row.commitSha ?? "",
            "",
          ],
        ],
      },
    } as unknown as Parameters<typeof sheets.spreadsheets.values.append>[0]);
    return { ok: true };
  } catch (e) {
    saveFallback(opts.runDir, "article-log", opts.row);
    return { ok: false, reason: `sheets_api_error:${(e as Error).message}` };
  }
}

function saveFallback(runDir: string, kind: string, payload: unknown): void {
  fs.mkdirSync(runDir, { recursive: true });
  const file = path.join(runDir, `${kind}.jsonl`);
  fs.appendFileSync(file, JSON.stringify(payload) + "\n", "utf-8");
}
