/**
 * Google Indexing API ラッパ（Phase 7 用）。
 *
 * - URL_UPDATED を1件だけ通知する想定
 * - サービスアカウント鍵が未配置なら no-op で warn を返す
 * - 鍵が来たら `npm install googleapis` するだけで動く構造
 */

import * as fs from "node:fs";
import * as path from "node:path";

export type IndexingResult = { ok: boolean; reason?: string };

export async function notifyIndexing(opts: {
  rootDir: string;
  url: string;
}): Promise<IndexingResult> {
  const credPath = process.env.GOOGLE_INDEXING_CREDENTIALS_PATH;
  if (!credPath) {
    return { ok: false, reason: "credentials_missing (set GOOGLE_INDEXING_CREDENTIALS_PATH)" };
  }
  const fullCred = path.resolve(opts.rootDir, credPath);
  if (!fs.existsSync(fullCred)) {
    return { ok: false, reason: `credentials_file_not_found:${credPath}` };
  }

  // googleapis 未インストール時に tsc が失敗しないように any 経由で動的 import。
  // 実 install 後は型が効く構造で問題ない。
  let google: {
    auth: { GoogleAuth: new (opts: unknown) => unknown };
    indexing: (opts: unknown) => { urlNotifications: { publish: (req: unknown) => Promise<unknown> } };
  };
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google = ((await import("googleapis" as never)) as any).google;
  } catch {
    return {
      ok: false,
      reason: "googleapis_package_not_installed (run: npm install googleapis)",
    };
  }

  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: fullCred,
      scopes: ["https://www.googleapis.com/auth/indexing"],
    });
    const indexing = google.indexing({ version: "v3", auth });
    await indexing.urlNotifications.publish({
      requestBody: { url: opts.url, type: "URL_UPDATED" },
    } as Parameters<typeof indexing.urlNotifications.publish>[0]);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: `indexing_api_error:${(e as Error).message}` };
  }
}
