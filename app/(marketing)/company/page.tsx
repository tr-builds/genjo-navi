import type { Metadata } from "next";

import { ComparisonView } from "@/components/company/comparison-view";

export const metadata: Metadata = {
  title: "業者比較｜原状回復・B工事 厳選10社",
  description:
    "オフィス原状回復・B工事の業者10社を料金体系・削減実績・対応規模で横並び比較。最大5社を選んで一括見積もりを依頼できます。",
  alternates: { canonical: "https://genjo-navi.jp/company" },
};

export default function CompanyIndexPage() {
  return <ComparisonView />;
}
