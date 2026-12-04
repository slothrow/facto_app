// 날짜/달 이동 줄: ‹ 제목 › [오늘]. 모든 탭이 같은 컴포넌트를 쓴다.
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from './icons.tsx';

export function DateNav({
  title,
  onPrev,
  onNext,
  onToday,
  prevLabel = '이전',
  nextLabel = '다음',
  badge,
}: {
  title: ReactNode;
  onPrev: () => void;
  onNext: () => void;
  /** 없으면 [오늘] 버튼을 그리지 않는다 */
  onToday?: () => void;
  prevLabel?: string;
  nextLabel?: string;
  /** 제목 옆 상태 칩(예: 초안/확정) */
  badge?: ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center gap-0.5">
      <button type="button" onClick={onPrev} aria-label={prevLabel} className="flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
        <ChevronLeft className="h-[22px] w-[22px]" />
      </button>
      <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 text-[17px] font-bold">
        <span className="truncate">{title}</span>
        {badge}
      </div>
      <button type="button" onClick={onNext} aria-label={nextLabel} className="flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
        <ChevronRight className="h-[22px] w-[22px]" />
      </button>
      {onToday && (
        <button type="button" onClick={onToday} className="flex h-11 items-center rounded-ctl px-2 text-[13.5px] font-bold text-ink2 hover:bg-hover">
          <span className="flex h-9 items-center rounded-[10px] border border-line bg-surface px-3">오늘</span>
        </button>
      )}
    </div>
  );
}
