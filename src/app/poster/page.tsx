import type { Metadata } from "next";
import PosterEditor from "@/components/PosterEditor";

export const metadata: Metadata = { title: "포스터 편집기" };

export default function PosterPage() {
  return <PosterEditor />;
}
