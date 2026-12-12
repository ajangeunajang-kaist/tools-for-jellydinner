import type { Metadata } from "next";
import ProgramBookEditor from "@/components/ProgramBookEditor";

export const metadata: Metadata = { title: "프로그램북" };

export default function ProgramBookPage() {
  return <ProgramBookEditor />;
}
