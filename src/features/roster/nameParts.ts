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

/** 메모 글자가 칸 폭에서 몇 줄이 될지 어림(한글 11px, 들여쓰기 5px 뺀 폭 ≈ 5글자, 영문·숫자는 절반쯤) */
export function noteLines(note: string, perLine = 5): number {
  if (!note) return 0;
  let w = 0;
  for (const ch of note) w += /[\x20-\x7e]/.test(ch) ? 0.55 : 1;
  return Math.max(1, Math.ceil(w / perLine));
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
