// 선택 메뉴(세그먼트). 최대 3개, 모든 탭 같은 컴포넌트.
import type { ReactNode } from 'react';

export interface SegOption<T extends string> {
  id: T;
  label: string;
  /** 빨간 숫자(예: 대기자 2) */
  count?: number;
  /** label 대신 그릴 것(필요할 때만) */
  node?: ReactNode;
}

export function Segmented<T extends string>({ options, value, onChange, className = '' }: { options: SegOption<T>[]; value: T; onChange: (id: T) => void; className?: string }) {
  return (
    <div role="tablist" className={`mb-2.5 flex rounded-ctl bg-seg p-[3px] ${className}`}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.id)}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-[10px] text-[14.5px] font-bold ${on ? 'bg-surface text-ink shadow-[0_1px_3px_rgba(16,24,40,.1)]' : 'text-ink2'}`}
          >
            {o.node ?? o.label}
            {o.count ? <em className="ml-1 not-italic text-danger">{o.count}</em> : null}
          </button>
        );
      })}
    </div>
  );
}
