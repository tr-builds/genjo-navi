import type { ComponentType, SVGProps } from "react";
import {
  Calculator,
  FileText,
  Sparkles,
  Star,
  Wrench,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/tool/calculator",
    label: "費用相場",
    description: "規模別の概算シミュレーター",
    icon: Calculator,
  },
  {
    href: "/company",
    label: "業者比較",
    description: "厳選10社を徹底比較",
    icon: Star,
  },
  {
    href: "/column",
    label: "コラム",
    description: "契約・費用・交渉の実務記事",
    icon: FileText,
  },
  {
    href: "/tool/diagnosis",
    label: "ツール",
    description: "3秒診断・業者マッチング",
    icon: Wrench,
  },
  {
    href: "/column/case",
    label: "事例",
    description: "減額成功のケーススタディ",
    icon: Sparkles,
  },
];
