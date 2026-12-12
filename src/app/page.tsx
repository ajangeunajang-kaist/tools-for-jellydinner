import Link from "next/link";
import { Footer } from "@/components/ui";

const CARDS = [
  {
    href: "/poster",
    title: "포스터",
    img: "/landing/poster.jpg",
  },
  {
    href: "/flyer",
    title: "웹전단",
    img: "/landing/flyer.jpg",
  },
  {
    href: "/cardnews",
    title: "카드뉴스",
    img: "/landing/cardnews.jpg",
  },
  {
    href: "/programbook",
    title: "프로그램북",
    img: "/landing/programbook.jpg",
  },
];

export default function Home() {
  return (
    <div className="flex w-full flex-1 flex-col p-5 sm:p-8">
      <header>
        <h1 className="[font-family:var(--font-template)] text-lg font-semibold">국립현대무용단 젤리디너 Jelly Dinner<br />2027 지역투어 홍보물 디자인</h1>
      </header>

      <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-[repeat(4,minmax(0,440px))]">
        {CARDS.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="group flex flex-col overflow-hidden rounded-lg border border-neutral-200 transition hover:border-neutral-900 dark:border-neutral-800 dark:hover:border-neutral-300"
          >
            <div className="aspect-[3/4] overflow-hidden bg-neutral-100 dark:bg-neutral-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.img} alt="" className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.02]" />
            </div>
            <div className="p-3 sm:p-5">
              <p className="text-sm font-semibold sm:text-base">{c.title}</p>
            </div>
          </Link>
        ))}
      </div>

      <Footer className="mt-auto pt-14" inquiriesFirst />
    </div>
  );
}
