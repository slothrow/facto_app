// 공통 UI: 버튼, 바텀시트, 확인 대화상자, 카드, 입력칸. 색·글자·둥글기는 docs/academy/DESIGN.md 토큰.
// 모바일 기준: 누르는 영역 44px 이상(min-h-11), 본문 15px.
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { CloseIcon } from './icons.tsx';
import { pressGuard } from './pressGuard.ts';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-pri text-white active:bg-pri-dark disabled:bg-line disabled:text-ink3',
  secondary: 'bg-surface text-ink border border-line active:bg-hover disabled:text-ink3',
  danger: 'bg-danger text-white active:opacity-90 disabled:bg-line disabled:text-ink3',
  ghost: 'bg-transparent text-ink2 active:bg-hover hover:bg-hover',
};

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`min-h-11 rounded-ctl px-4 text-[15px] font-bold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
    />
  );
}

/**
 * 창이 막 열린 0.5초 동안, 그리고 길게 누르는 손을 떼기 전·뗀 뒤 0.6초 동안의 click은 삼킨다. 길게 눌러서 창을 열면, 손을 뗄 때 생기는 click이 새로 뜬 창 위(바깥·버튼)에 떨어져
 * 창이 바로 닫히거나 버튼이 눌리기 때문이다(30단계 L1).
 */
function useSwallowFirstClicks() {
  const openedAt = useRef(Date.now());
  return (e: MouseEvent) => {
    if (Date.now() - openedAt.current < 500 || pressGuard.active()) {
      e.stopPropagation();
      e.preventDefault();
    }
  };
}

export function BottomSheet({
  title,
  onClose,
  children,
  right,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** 제목 옆(닫기 버튼 앞)에 둘 것 */
  right?: ReactNode;
}) {
  const swallow = useSwallowFirstClicks();
  // 손잡이를 아래로 끌면 닫힌다(31단계)
  const [dragY, setDragY] = useState(0);
  const startY = useRef<number | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[rgba(17,20,28,.38)]" onClickCapture={swallow} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
        className="max-h-[90vh] w-full max-w-[640px] overflow-y-auto rounded-t-sheet bg-surface px-4 pt-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-6px_24px_rgba(16,24,40,.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          data-testid="sheet-handle"
          className="-mx-4 -mt-2.5 mb-0 flex h-8 touch-none items-center justify-center"
          onTouchStart={(e) => {
            startY.current = e.touches[0].clientY;
          }}
          onTouchMove={(e) => {
            if (startY.current !== null) setDragY(Math.max(0, e.touches[0].clientY - startY.current));
          }}
          onTouchEnd={() => {
            const far = dragY > 70;
            startY.current = null;
            setDragY(0);
            if (far) onClose();
          }}
        >
          <div className="h-1 w-10 rounded bg-[#D6D9DE]" />
        </div>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-[20px] font-extrabold">{title}</h2>
          {right}
          <button type="button" onClick={onClose} aria-label="닫기" className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const swallow = useSwallowFirstClicks();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(17,20,28,.38)] px-4" onClickCapture={swallow} onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-box bg-surface p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-1.5 text-[20px] font-extrabold">{title}</h2>
        {body && <div className="mb-5 text-[15px] text-ink2">{body}</div>}
        <div className={`flex justify-end gap-2 ${body ? '' : 'mt-4'}`}>
          <Button onClick={onCancel}>취소</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Card({ title, children, className = '' }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-box border border-line bg-surface p-4 ${className}`}>
      {title && <h2 className="mb-3 text-[13px] font-extrabold text-ink2">{title}</h2>}
      {children}
    </section>
  );
}

export const inputClass =
'min-h-11 w-full rounded-ctl border border-line bg-surface px-3 text-[15px] focus:border-pri focus:outline-none';

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-bold text-ink2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[13px] text-ink2">{hint}</span>}
    </label>
  );
}

/** 요일 여러 개 고르기(토글 버튼) */
export function WeekdayPicker({
  value,
  onChange,
  options,
}: {
  value: number[];
  onChange: (v: number[]) => void;
  options: number[];
}) {
  const names = ['일', '월', '화', '수', '목', '금', '토'];
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((wd) => {
        const on = value.includes(wd);
        return (
          <button
            key={wd}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== wd) : [...value, wd].sort((a, b) => a - b))}
            className={`h-11 w-11 rounded-ctl border text-[15px] font-bold ${
              on ? 'border-pri bg-pri text-white' : 'border-line bg-surface text-ink2'
            }`}
          >
            {names[wd]}
          </button>
        );
      })}
    </div>
  );
}

/** 켜고 끄는 스위치(남색). 누르는 영역 44px */
export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex h-11 w-14 shrink-0 items-center justify-center disabled:opacity-50"
    >
      <span className={`flex h-[26px] w-[46px] items-center rounded-[13px] p-[3px] transition-colors ${on ? 'bg-pri' : 'bg-[#C9CDD4]'}`}>
        <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

/** 시트 안 묶음 이름(13/800) */
export const SectionLabel = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="mt-4 mb-2 flex items-center justify-between text-[13px] font-extrabold text-ink2">
    <h3>{children}</h3>
    {right}
  </div>
);
