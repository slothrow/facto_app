// 시간표 칸에 보이는 짧은 이름(PROMPTS_12). 숙제 4자, 블록(학원·일정) 5자. 원래 이름은 시트·이미지 상세·하루 보기에 그대로 보인다.
export const HOMEWORK_SHORT_MAX = 4;
export const BLOCK_SHORT_MAX = 5;

/** 글자(이모지 포함) 단위로 n자까지 */
export const clipChars = (s: string, n: number) => Array.from(s.trim()).slice(0, n).join('');
export const charCount = (s: string) => Array.from(s).length;

/** 숙제 칸 이름: 짧은 이름이 있으면 그것, 비면 이름 앞 4자 */
export const homeworkShort = (h: { name: string; shortName?: string | null }) => clipChars(h.shortName?.trim() || h.name, HOMEWORK_SHORT_MAX);

/** 블록·학원 칸 이름: 짧은 이름이 있으면 그것, 비면 이름 앞 5자 */
export const blockShort = (fullName: string, shortName?: string | null) => clipChars(shortName?.trim() || fullName, BLOCK_SHORT_MAX);
