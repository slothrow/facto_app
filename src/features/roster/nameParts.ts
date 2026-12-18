// 이름 칸 한 개로 구분·메모를 쓴다(PROMPTS_27 B3). 이름 = 첫 띄어쓰기 앞.
// - 그 뒤 첫 낱말이 학년 표시(5세·6세·7세·초1~초6)면 grade(이름 옆 작은 글자), 나머지는 note(이름 아래 줄 작은 글자)
// - 학년 표시가 아니면 뒤 전체가 note. 공백이 없으면 이름만. 앞뒤·겹친 공백은 정리한다.
export interface NameBits {
  main: string;
  grade: string;
  note: string;
}

const GRADE_WORD = /^(5세|6세|7세|초[1-6])$/;

export function splitName(full: string): NameBits {
  const t = full.trim().replace(/\s+/g, ' ');
  const i = t.indexOf(' ');
  if (i < 0) return { main: t, grade: '', note: '' };
  const main = t.slice(0, i);
  const rest = t.slice(i + 1);
  const j = rest.indexOf(' ');
  const first = j < 0 ? rest : rest.slice(0, j);
  if (GRADE_WORD.test(first)) return { main, grade: first, note: j < 0 ? '' : rest.slice(j + 1) };
  return { main, grade: '', note: rest };
}

const charW = (ch: string) => (/[\x20-\x7e]/.test(ch) ? 0.55 : 1);
const wordW = (w: string) => [...w].reduce((a, ch) => a + charW(ch), 0);

/**
 * 메모를 칸 폭에 넣었을 때의 줄 수와 마지막 줄 채움(글자 폭 단위).
 * 줄바꿈은 낱말(띄어쓰기) 단위: 낱말이 줄에 안 들어가면 다음 줄로, 한 줄보다 긴 낱말만 글자 중간에서 자른다
 * (화면은 word-break: keep-all + overflow-wrap: anywhere). 한글 11px, 들여쓰기 5px 뺀 폭 ≈ 5글자, 영문·숫자는 절반쯤.
 */
export function noteWrap(note: string, perLine = 5): { lines: number; lastWidth: number } {
  const words = note.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lines: 0, lastWidth: 0 };
  let lines = 1;
  let used = 0;
  for (const w of words) {
    const ww = wordW(w);
    const gap = used > 0 ? 0.3 : 0;
    if (used > 0 && used + gap + ww <= perLine) {
      used += gap + ww;
    } else if (ww <= perLine) {
      if (used > 0) lines += 1;
      used = ww;
    } else {
      // 긴 낱말: 현재 줄에서 이어 자르지 않고 새 줄부터 글자 단위로
      if (used > 0) lines += 1;
      const extra = Math.ceil(ww / perLine) - 1;
      lines += extra;
      used = ww - extra * perLine;
    }
  }
  return { lines, lastWidth: used };
}

/** 메모 줄 수 어림 */
export function noteLines(note: string, perLine = 5): number {
  return noteWrap(note, perLine).lines;
}

/** 메모 한 줄의 높이(px) */
export const NOTE_LINE_PX = 13;

/** 이름 목록에서 메모 때문에 더 필요한 높이(px) */
/** 메모가 있는 이름마다 어림 오차 여유 2px */
export const notesExtraPx = (names: string[]): number =>
  names.reduce((s, n) => {
    const lines = noteLines(splitName(n).note);
    return s + (lines ? lines * NOTE_LINE_PX + 2 : 0);
  }, 0);

/** 반 칸 맨 아래 오른쪽 "3/4"가 차지하는 줄 높이(px) */
export const COUNT_LINE_PX = 13;

/** 이름 목록의 마지막 줄 오른쪽에 남는 폭이 모자라 인원이 이름과 겹칠 것 같은지(어림). 칸 안쪽 폭 ≈ 60px(폰), 인원 글자 ≈ 22px */
export function countClashes(names: { text: string; upcoming?: boolean }[]): boolean {
  const last = names[names.length - 1];
  if (!last) return false;
  const room = 60 - 22;
  if (last.upcoming) return (1 + wordW(last.text.split(/\s+/)[0])) * 12 > room;
  const { main, grade, note } = splitName(last.text);
  if (note) {
    const { lastWidth } = noteWrap(note);
    return lastWidth * 11 + 5 > room;
  }
  return wordW(main) * 12.5 + (grade ? 3 + grade.length * 8 : 0) > room;
}
