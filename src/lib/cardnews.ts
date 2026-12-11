// Instagram card news (4:5, 1080 × 1350). Two fixed designs on the same frame (public/cardnews/frame.png);
// only the text changes. Measurements come from the reference cards (공연시간/지연입장, 연령확인/안내사항).

export const CARD_W = 1080;
export const CARD_H = 1350;
export const FRAME_SRC = "/cardnews/frame.png";

/** One half of the white box: green title, large black line(s), small notes. Empty parts collapse.
 *  In notes, a line starting with ※ is a bullet; in left-aligned notes the other lines hang under its text. */
export type CardSection = { title: string; main: string; notes: string };

export type CardId = "a" | "b";
export type Card = { top: CardSection; bottom: CardSection };

export type CardNewsData = { version: 1; cards: Record<CardId, Card> };

/** What each design shows: card B's lower half is a left-aligned notice list without a large line. */
type Half = { main: boolean; notesAlign: "center" | "left"; notesGap: number }; // notesGap: space between the large line and the notes
export const DESIGNS: Record<CardId, { label: string; top: Half; bottom: Half }> = {
  a: { label: "카드 1", top: { main: true, notesAlign: "center", notesGap: 24 }, bottom: { main: true, notesAlign: "center", notesGap: 24 } },
  b: { label: "카드 2", top: { main: true, notesAlign: "center", notesGap: 16 }, bottom: { main: false, notesAlign: "left", notesGap: 16 } },
};

export const DEFAULT_CARDNEWS: CardNewsData = {
  version: 1,
  cards: {
    a: {
      top: { title: "공연시간", main: "60분", notes: "" },
      bottom: { title: "지연입장", main: "공연시작 후 5분", notes: "※ 최대 15분까지 입장 가능" },
    },
    b: {
      top: {
        title: "연령확인",
        main: "48개월 이상 입장 가능",
        notes: "※ 생년월일을 확인할 수 있는 증빙서류 필수\n※ 미취학 어린이는 보호자와 함께 입장 권장(1인 1티켓)",
      },
      bottom: {
        title: "안내사항",
        main: "",
        notes: [
          "※ 공연 장면 중 작은 스마일볼을 던지는 부분이 있습니다. 무용수가 사인을 보내면",
          "함께 공을 던져주시기 바랍니다.",
          "※ 해당 장면에서는 객석 쪽에도 스마일볼이 날아올 수 있으니 관람 시",
          "참고 부탁드립니다.",
          "※ 보호자분들께서는 어린이 관객들이 놀라지 않도록 미리 안내 부탁드립니다.",
        ].join("\n"),
      },
    },
  },
};

export function normalizeCardNews(d: unknown): CardNewsData {
  const c = d as Partial<CardNewsData> | null;
  if (!c || c.version !== 1 || !c.cards) return DEFAULT_CARDNEWS;
  const sec = (s: Partial<CardSection> | undefined, def: CardSection): CardSection => ({
    title: s?.title ?? def.title,
    main: s?.main ?? def.main,
    notes: s?.notes ?? def.notes,
  });
  const card = (id: CardId): Card => ({
    top: sec(c.cards?.[id]?.top, DEFAULT_CARDNEWS.cards[id].top),
    bottom: sec(c.cards?.[id]?.bottom, DEFAULT_CARDNEWS.cards[id].bottom),
  });
  return { version: 1, cards: { a: card("a"), b: card("b") } };
}
