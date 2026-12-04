// 반 카드 통일 컴포넌트(시안 v5·v9): 연한 학년 색 바탕 + 같은 계열 1px 테두리 + 검은 글자.
// 왼쪽 색 줄(사이드 스트라이프)은 앱 어디에도 쓰지 않는다. 고른 상태 = 2px 은은한 남색 빛.
import type { ReactNode } from 'react';

/** 학년 코드(engine/grade.ts: 6=7세, 7=초1, 8=초2, 9=초3) → 색 이름. 그 밖은 회색(gx) */
export function gradeTone(gradeCode: number | null | undefined): 'g0' | 'g1' | 'g2' | 'g3' | 'gx' {
  return gradeCode === 6 ? 'g0' : gradeCode === 7 ? 'g1' : gradeCode === 8 ? 'g2' : gradeCode === 9 ? 'g3' : 'gx';
}

/** 학년 색 클래스(시간표 블록·문구 카드 머리 등에서 같이 쓴다) */
export const TONE_HEAD: Record<string, string> = { g0: 'bg-g0', g1: 'bg-g1', g2: 'bg-g2', g3: 'bg-g3', gx: 'bg-gx' };
export const TONE_EDGE: Record<string, string> = { g0: 'border-g0-edge', g1: 'border-g1-edge', g2: 'border-g2-edge', g3: 'border-g3-edge', gx: 'border-gx-edge' };

const TONE: Record<string, string> = {
  g0: 'bg-g0 border-g0-edge',
  g1: 'bg-g1 border-g1-edge',
  g2: 'bg-g2 border-g2-edge',
  g3: 'bg-g3 border-g3-edge',
  gx: 'bg-gx border-gx-edge',
};

export function ClassChip({
  tone,
  selected,
  onClick,
  title,
  sub,
  className = '',
  children,
  ariaLabel,
}: {
  tone: keyof typeof TONE;
  selected?: boolean;
  onClick?: () => void;
  title?: ReactNode;
  sub?: ReactNode;
  className?: string;
  children?: ReactNode;
  ariaLabel?: string;
}) {
  const cls = `flex min-h-[58px] flex-col items-center justify-center rounded-ctl border px-2 py-1.5 text-center ${TONE[tone] ?? TONE.gx} ${
    selected ? 'shadow-[0_0_0_2px_rgba(31,58,138,.28),0_2px_6px_rgba(16,24,40,.08)]' : ''
  } ${className}`;
  const inner = children ?? (
    <>
      <span className="text-[16px] font-extrabold leading-tight">{title}</span>
      {sub && <span className={`mt-0.5 text-[12px] leading-tight ${selected ? 'text-ink' : 'text-ink2'} font-semibold`}>{sub}</span>}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={selected} aria-label={ariaLabel} className={cls}>
      {inner}
    </button>
  ) : (
    <div className={cls} aria-label={ariaLabel}>
      {inner}
    </div>
  );
}
