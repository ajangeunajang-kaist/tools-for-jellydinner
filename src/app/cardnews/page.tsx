import type { Metadata } from "next";
import CardNewsEditor from "@/components/CardNewsEditor";

export const metadata: Metadata = { title: "카드뉴스" };

export default function CardNewsPage() {
  return <CardNewsEditor />;
}
