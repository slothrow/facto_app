// 이름 표시(PROMPTS_27 B3): 이름은 크게, 학년 표시(5세·초3 …)는 옆에 작고 흐리게, 그 밖의 메모는 아래 줄에 갈색(#9A5B13) 11px·왼쪽 5px 들여쓰기(M1, 흰 바탕 대비 5.4:1).
import { splitName } from '../features/roster/nameParts.ts';

export function NameParts({ name, size = 16, subSize = 12, className = '' }: { name: string; size?: number; subSize?: number; className?: string }) {
  const { main, grade, note } = splitName(name);
  return (
    <span className={className}>
      <span className="font-bold" style={{ fontSize: size }}>
        {main}
      </span>
      {grade && (
        <small className="ml-1 font-semibold text-ink3" style={{ fontSize: subSize }}>
          {grade}
        </small>
      )}
      {note && (
        <span className="block font-semibold whitespace-normal text-[#9A5B13]" style={{ fontSize: 11, lineHeight: '13px', paddingLeft: 5, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
          {note}
        </span>
      )}
    </span>
  );
}
