// 이름 표시(PROMPTS_27 B3): 이름은 크게, 학년 표시(5세·초3 …)는 옆에 작고 흐리게, 그 밖의 메모는 아래 줄에 작게.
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
        <span className="block font-semibold whitespace-normal break-words text-[#4A505C]" style={{ fontSize: Math.max(subSize + 2, 12), lineHeight: '14px' }}>
          {note}
        </span>
      )}
    </span>
  );
}
