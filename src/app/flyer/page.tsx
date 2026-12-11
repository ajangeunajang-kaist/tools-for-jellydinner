import type { Metadata } from "next";
import FlyerEditor from "@/components/FlyerEditor";

export const metadata: Metadata = { title: "웹전단 편집기" };

export default function FlyerPage() {
  return <FlyerEditor />;
}
