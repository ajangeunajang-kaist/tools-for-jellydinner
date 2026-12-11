import type { Metadata } from "next";
import PosterEditor from "@/components/PosterEditor";

export const metadata: Metadata = { title: "포스터 편집기 · KNCDC Promo Templates" };

export default function PosterPage() {
  return <PosterEditor />;
}
