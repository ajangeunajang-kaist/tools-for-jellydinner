// Web flyer (젤리디너). Layout follows the reference "웹전단.pdf": 750 design px wide, poster on top,
// then a yellow panel with side stripes, intro copy, choreographer, credits and performance info.

export const DESIGN_WIDTH = 750;

export type Row = { label: string; value: string };

export type FlyerData = {
  version: 2;
  hero: { src: string | null }; // null = the poster made in the poster editor
  lead: string; // large intro copy; a blank line = paragraph gap
  body: string; // intro body
  choreo: { photo: string; title: string; bio: string };
  credits: Row[];
  info: Row[];
};

export const DEFAULT_DATA: FlyerData = {
  version: 2,
  hero: { src: null },
  lead: [
    "천천히 돌아가도, 실수투성이어도 괜찮아!",
    "",
    "구르고, 넘어지고, 튀어오르며 돌아가는",
    "달콤한 젤리 공장의 우당탕탕 하루!",
    "",
    "작고 달콤한 젤리 하나를 만들기 위해",
    "오늘도 젤리 공장은 뱅글뱅글 돌아간다",
  ].join("\n"),
  body: [
    "어린이 무용 〈젤리디너〉는 빠르고 편한 지름길 대신",
    "돌고 돌아 가는 과정이 얼마나 흥미롭고 재미난 이야기로",
    "넘쳐나는지에 대해 이야기한다.",
    "",
    "꼬불꼬불 돌아가는 길에는 실수와 웃음, 쉼과 모험이 함께 있다.",
    "사람과 사람, 사물과 사물, 그리고 사람과 사물을 잇는 작은 스킨쉽들이 모여",
    "사소하고도 따뜻한 에피소드를 만든다.",
    "",
    "지금도 장난감과 노는 것을 사랑하는 안무가는",
    "느리고, 비효율적이고, 어쩌면 쓸모 없는 무용작업을 하는 안무가가 되었다.",
    "어린 시절의 모방과 탐구 속에서 왜(Why)와 어떻게(How)를 묻던 긴 시간들.",
    "〈젤리디너〉의 장면을 통해 그때의 궁금해하던 마음을 다시 꺼내본다.",
  ].join("\n"),
  choreo: {
    photo: "/flyer/choreographer.jpg",
    title: "안무 이재영",
    bio: [
      "이재영은 ‘시나브로 가슴에’의 예술감독으로 ‘조금씩 조금씩’ 춤을 통해",
      "우리의 삶과 사람들에 대해 이야기하고 공감하려는 목적으로",
      "‘시나브로 가슴에’를 설립했다. 그는 연극 연출, 음악, 배우, 마임, 설치 미술",
      "등 다양한 분야의 아티스트들과의 협업을 통해 매 공연마다 새로운",
      "시도와 모험을 펼치며 춤의 영역을 점차 확장해 나가고자 하는 안무가이다.",
      "",
      "2022년에는 국립현대무용단 HIP合 중 〈메커니즘〉을 안무하였으며",
      "2023년에는 EU 수교 60주년 기념 문화행사의 일환으로 벨기에,",
      "스페인, 영국 문화원의 초청을 받아 해외 공연을 선보였다.",
      "또한, 당해 창작산실에서 〈태양〉을 안무했으며 작품 〈구조의 구조〉에서는",
      "배리어프리 버전을 함께 제작하여 더 많은 관객들이 작품에 접근할 수 있도록",
      "하며 안무의 가능성을 넓혔다. 이처럼 그는 작품마다 다양한 접근 방식을",
      "시도하며 춤의 영역을 확장하고 있다.",
    ].join("\n"),
  },
  credits: [
    { label: "안무", value: "이재영" },
    { label: "드라마투르그", value: "권지현" },
    { label: "출연", value: "김경민\n김소연\n이우빈\n정철인\n정혜지" },
    { label: "작곡·연주", value: "채석진" },
    { label: "시노그래퍼", value: "김종석" },
    { label: "무대감독", value: "안지형" },
    { label: "조명디자인", value: "이정윤" },
    { label: "음향디자인", value: "정새롬" },
    { label: "의상디자인", value: "임선열" },
    { label: "협력프로듀서", value: "조하나" },
  ],
  info: [
    { label: "날짜", value: "2027.5.16(토) – 24(일)" },
    { label: "시간", value: "화  3PM  |  금  3PM·7:30PM\n수·목·토·일  11AM·3PM\n(월요일 공연없음)" },
    { label: "장소", value: "예술의전당 자유소극장" },
    { label: "관람연령", value: "48개월 이상" },
    { label: "티켓", value: "전석 30,000원" },
    { label: "예매", value: "예술의전당 1668-1352\nsac.or.kr\nNOL 티켓 1544-1555\nnol.interpark.com/ticket" },
    { label: "주최", value: "국립현대무용단 kncdc.kr" },
  ],
};

// previous default intro body: saved copies that were never edited move to the new default
const OLD_BODY = [
    "어린이 무용 〈젤리디너〉는 빠르고 편한 지름길 대신 돌고 돌아 가는 과정이",
    "얼마나 흥미롭고 재미난 이야기로 넘쳐나는지에 대해 이야기한다.",
    "",
    "꼬불꼬불 돌아가는 길에는 실수와 웃음, 쉼과 모험이 함께 있다.",
    "사람과 사람, 사물과 사물, 그리고 사람과 사물을 잇는 작은 스킨쉽들이 모여",
    "사소하고도 따뜻한 에피소드를 만든다.",
    "",
    "지금도 장난감과 노는 것을 사랑하는 안무가는 느리고, 비효율적이고,",
    "어쩌면 쓸모 없는 무용작업을 하는 안무가가 되었다. 어린 시절의 모방과",
    "탐구 속에서 왜(Why)와 어떻게(How)를 묻던 긴 시간들.",
    "〈젤리디너〉의 장면을 통해 그때의 궁금해하던 마음을 다시 꺼내본다.",
  ].join("\n");

/** Anything that isn't a v2 flyer (e.g. the old Choreo Connection template) starts from the default. */
export function normalizeFlyer(d: unknown): FlyerData {
  const f = d as Partial<FlyerData> | null;
  if (!f || f.version !== 2) return DEFAULT_DATA;
  return {
    ...DEFAULT_DATA,
    ...f,
    hero: f.hero ?? DEFAULT_DATA.hero,
    body: f.body === undefined || f.body === OLD_BODY ? DEFAULT_DATA.body : f.body,
    choreo: DEFAULT_DATA.choreo, // the choreographer block is fixed
    credits: Array.isArray(f.credits) ? f.credits : DEFAULT_DATA.credits,
    // the tour is in 2027: older saved data may still say 2026
    info: Array.isArray(f.info) ? f.info.map((r) => ({ ...r, value: r.value.replace(/\b2026(?=\.\d)/g, "2027") })) : DEFAULT_DATA.info,
  } as FlyerData;
}
