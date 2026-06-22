/**
 * git 経由の公開ヘルパ。
 *
 * - Phase 6 で MDX を `git add` → `commit` → `push`
 * - デフォルトは何もしない（dryRun + autoCommit/autoPush フラグが false）
 * - autoCommit のみ true → ローカルコミットまで
 * - autoPush も true → origin/main へ push（Vercel 自動デプロイがトリガされる）
 *
 * 安全弁:
 * - main ブランチ以外への push は警告のみで実行（個人プロジェクト前提）
 * - リモートが未設定の場合は push をスキップ
 * - working tree が dirty（他のファイルにも変更がある）場合は対象 MDX のみを add する
 */

import { execSync } from "node:child_process";

export type GitPublishOptions = {
  /** プロジェクトルート（git コマンドの cwd） */
  rootDir: string;
  /** add 対象のファイル（プロジェクトルートからの相対パス） */
  filePath: string;
  /** コミットメッセージ */
  message: string;
  /** ローカルコミットを行うか */
  doCommit: boolean;
  /** リモートに push するか（doCommit 時のみ有効） */
  doPush: boolean;
};

export type GitPublishResult = {
  staged: boolean;
  committed: boolean;
  pushed: boolean;
  commitSha?: string;
  branch: string;
  warnings: string[];
};

function git(rootDir: string, args: string): string {
  return execSync(`git ${args}`, { cwd: rootDir, encoding: "utf-8" }).trim();
}

export function publishViaGit(opts: GitPublishOptions): GitPublishResult {
  const warnings: string[] = [];
  const branch = git(opts.rootDir, "rev-parse --abbrev-ref HEAD");

  if (branch !== "main" && branch !== "master") {
    warnings.push(`現在のブランチが ${branch}（main/master でない）`);
  }

  // Stage
  git(opts.rootDir, `add ${shellEscape(opts.filePath)}`);
  const staged = true;

  if (!opts.doCommit) {
    return { staged, committed: false, pushed: false, branch, warnings };
  }

  // Commit
  const escapedMsg = opts.message.replace(/"/g, '\\"');
  // フックや署名はユーザー設定に従う（--no-verify は付けない）
  git(opts.rootDir, `commit -m "${escapedMsg}"`);
  const commitSha = git(opts.rootDir, "rev-parse HEAD");

  if (!opts.doPush) {
    return { staged, committed: true, pushed: false, commitSha, branch, warnings };
  }

  // Check remote exists
  let hasRemote = true;
  try {
    git(opts.rootDir, "remote get-url origin");
  } catch {
    hasRemote = false;
    warnings.push("リモート origin が未設定のため push をスキップ");
  }

  if (!hasRemote) {
    return { staged, committed: true, pushed: false, commitSha, branch, warnings };
  }

  git(opts.rootDir, `push origin ${branch}`);

  return { staged, committed: true, pushed: true, commitSha, branch, warnings };
}

function shellEscape(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}
