// 이름 표시: 첫 단어는 크게, 공백 뒤(학년 등 구분)는 작은 보조색 글자.
import { splitName } from '../features/roster/nameParts.ts';

export function NameParts({ name, size = 16, subSize = 12, className = '' }: { name: string; size?: number; subSize?: number; className?: string }) {
  const { main, sub } = splitName(name);
  return (
    <span className={className}>
      <span className="font-bold" style={{ fontSize: size }}>
        {main}
      </span>
      {sub && (
        <small className="ml-1 font-semibold text-ink3" style={{ fontSize: subSize }}>
          {sub}
        </small>
      )}
    </span>
  );
}
