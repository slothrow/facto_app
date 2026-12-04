// 이름 칸 한 개로 동명이인을 구분한다: "박선우 초3" → 이름 "박선우" + 구분 "초3"(작은 글자).
// 공백이 없으면 구분 없음. 앞뒤 공백·여러 칸 공백은 정리한다.
export function splitName(full: string): { main: string; sub: string } {
  const t = full.trim().replace(/\s+/g, ' ');
  const i = t.indexOf(' ');
  return i < 0 ? { main: t, sub: '' } : { main: t.slice(0, i), sub: t.slice(i + 1) };
}
