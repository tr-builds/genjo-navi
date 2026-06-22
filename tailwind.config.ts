import type { Config } from "tailwindcss";

/**
 * Tailwind v4 は CSS-first（@theme in app/globals.css）が正。
 * このファイルは以下の用途に限定する:
 *   - content glob の明示（IDE / CI 用）
 *   - darkMode セレクタの固定
 *   - 将来の plugins（@tailwindcss/typography 等）追加先
 * デザイントークン（色・font・spacing・radius）は app/globals.css @theme inline を唯一の情報源にする。
 */
const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx,mdx}",
    "./components/**/*.{ts,tsx}",
    "./content/**/*.{md,mdx}",
    "./lib/**/*.{ts,tsx}",
  ],
  plugins: [],
};

export default config;
