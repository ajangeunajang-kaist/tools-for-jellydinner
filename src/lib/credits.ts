/* Program book page 19 — the credits. Two columns of text, laid out here once and drawn from the same
 * result in the preview (SVG) and in the PDFs, so both break lines identically.
 *
 * Text format (one textarea per column):
 *   # 제목            column heading with a rule under it
 *   역할 [Tab] 이름    a credit; long names wrap under the name column
 *   팀 이름           a line without a Tab is a sub-heading
 *   (empty line)      a gap of one line
 * All units are PDF points in the original page's space, y measured from the top of the media box. */

export const CREDITS_FONT = { family: "'Pretendard Variable', Pretendard, sans-serif", weight: 600, file: "/fonts/Pretendard-SemiBold.ttf", size: 7.5 };
export const CREDITS_COLOR = "#231f20";
const PITCH = 11;
const HEADING_PITCH = 15;
const RULE_DY = 4.07; // rule below a heading's baseline
export const RULE_WIDTH = 0.5;
const FIRST_BASELINE = 103.63;
const MAX_BASELINE = 640; // last line must stay inside the white box
const LABEL_GAP = 3; // when a role is wider than its column, the name follows after this gap

const COLUMNS = [
  { label: 83.45, value: 134.48, right: 259.4 },
  { label: 273.54, value: 324.57, right: 449.5 },
];

export type CreditsText = [string, string];
export type CreditsLayout = {
  texts: { x: number; y: number; text: string }[];
  rules: { x1: number; x2: number; y: number }[];
  /** columns whose text runs past the bottom of the box */
  overflow: number[];
};

function wrap(words: string[], first: number, rest: number, measure: (s: string) => number) {
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(next) > (lines.length ? rest : first)) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function layoutCredits(cols: CreditsText, measure: (s: string) => number): CreditsLayout {
  const out: CreditsLayout = { texts: [], rules: [], overflow: [] };
  cols.forEach((src, ci) => {
    const col = COLUMNS[ci];
    let y = FIRST_BASELINE;
    let last = 0;
    for (const raw of src.replace(/\r/g, "").split("\n")) {
      const line = raw.replace(/\s+$/, "");
      if (!line.trim()) {
        y += PITCH;
        continue;
      }
      if (line.startsWith("#")) {
        const text = line.replace(/^#+\s*/, "");
        out.texts.push({ x: col.label, y, text });
        out.rules.push({ x1: col.label, x2: col.right, y: y + RULE_DY });
        last = y;
        y += HEADING_PITCH;
        continue;
      }
      // role and name are split by a Tab (or, typed without one, by two or more spaces)
      const m = line.match(/^([^\t]*?)\s*\t\s*(.*)$/) ?? line.match(/^(\S.*?) {2,}(\S.*)$/);
      const label = (m ? m[1] : line).trim();
      const value = m ? m[2].trim() : "";
      if (label) out.texts.push({ x: col.label, y, text: label });
      if (value) {
        const start = label ? Math.max(col.value, col.label + measure(label) + LABEL_GAP) : col.value;
        const rows = wrap(value.split(/\s+/), col.right - start, col.right - col.value, measure);
        rows.forEach((t, i) => {
          out.texts.push({ x: i ? col.value : start, y, text: t });
          last = y;
          if (i < rows.length - 1) y += PITCH;
        });
      }
      last = y;
      y += PITCH;
    }
    if (last > MAX_BASELINE) out.overflow.push(ci);
  });
  return out;
}

/** Width measurer for the browser (canvas), in points at the credits font size. */
export function canvasMeasure(): (s: string) => number {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = `${CREDITS_FONT.weight} 100px ${CREDITS_FONT.family}`;
  ctx.fontKerning = "none"; // the PDF (pdf-lib) does not kern either
  const k = CREDITS_FONT.size / 100;
  return (s) => ctx.measureText(s).width * k;
}

export const DEFAULT_CREDITS: CreditsText = [
  `# 젤리디너
안무\t이재영
드라마투르그\t권지현
출연\t김경민 김소연 이우빈 정철인 정혜지
작곡·연주\t채석진
시노그래퍼\t김종석
무대감독\t안지형
조명디자인\t이정윤
음향디자인\t정새롬
의상디자인\t임선열
협력프로듀서\t조하나

무대조감독\t강하은
무대진행\t이학무 구지영
조명프로그래머\t이은송
조명팀장\t조문경
조명진행\t전준우 김형준 이재문 김지은 정혁진
음향오퍼레이터\t이주호

조명장비\t(주)위즈컴퍼니
음향장비\t셀로판사운드
무대제작\t두리무대
의상제작\t스튜디오 IM

공연영상\t602스튜디오
공연·연습사진\t황승택
무용수상해예방\t아르크 아티스트 재활회복

일러스트\t힙구
홍보물디자인\t협조적블루
홍보영상\t스튜디오구
홍보물번역\t라이온코리아
젤리협찬\t아모스

기획 PD\t김민하
홍보마케팅\t이소윤
컴퍼니매니저\t김경림`,
  `# 국립현대무용단
이사회
이사장\t신현택
이사\t강은영 김성용 김양근 최원석
감사\t홍승기

사무국장\t김철

경영팀
팀장\t송영철
팀원\t강덕윤 강정우 박승빈 서정은 이은 이주연 정연석(휴직)

기획팀
팀장\t곽아람
팀원\t김경림 김민하 김선홍 박진 이상 정서영 정예진
홍보마케팅팀
팀장\t이정은
팀원\t고유진 김지연 석현진 이소윤

댄스하우스운영TF팀
팀장\t이다희
팀원\t길민희 김가은 김세희

청년교육단원\t권기현 김민송 김수빈 김예림 김주영 나정운 박세림 박재현 박지윤 배소현 백진혁 성혜주 심현정 안지윤 원수경 유현승 윤승민 이민근 이보나 이유진 이진형 정세화 정의헌 홍두화 황예인

커뮤니케이터\t김나윤 김다혜 김보민 김혜원 박하리
춤·사이\t서가은



# 예술의전당
사장\t장한나
공연예술본부장\t서고우니
공연장운영부장\t양우제
무대운영부장\t윤대성
무대감독\t김상근 구본형
무대기계\t박진욱 정재헌 송영민
무대조명\t장상현 장해강 전동호
무대음향\t박재경 유인수
대관운영\t이상은 김희선
하우스매니저\t이빛나 손민지 신호철 신연주 박주아 서수진`,
];
