// 설정 화면 공용 조각(docs/harin/DESIGN.md "설정 화면", 시안 v4 ①). 색·크기는 harinTheme 토큰만 쓴다.
import type { ReactNode } from 'react';
import { HARIN_COLORS as C, TRAVEL_BG, type Palette } from '../harinTheme.ts';

/** 맨 위 줄: ‹(뒤로 = 저장 안 함) + 제목 + (고치기 화면이면) [저장] */
export function NavBar({ title, onBack, onSave, saveDisabled }: { title: string; onBack: () => void; onSave?: () => void; saveDisabled?: boolean }) {
  return (
    <div className="mb-2.5 flex h-11 items-center gap-1.5">
      <button type="button" aria-label="뒤로" onClick={onBack} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[24px]" style={{ color: C.ink2 }}>
        ‹
      </button>
      <h2 className="min-w-0 flex-1 truncate text-[18px] font-extrabold">{title}</h2>
      {onSave && (
        <button type="button" onClick={onSave} disabled={saveDisabled} className="h-[38px] shrink-0 rounded-xl px-4 text-[15px] font-bold text-white disabled:opacity-40" style={{ background: C.accent }}>
          저장
        </button>
      )}
    </div>
  );
}

/** 묶음 제목 */
export function Group({ children }: { children: ReactNode }) {
  return (
    <div className="mx-1 mt-4 mb-1.5 text-[12.5px] font-bold" style={{ color: C.ink3 }}>
      {children}
    </div>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-white [&>*+*]:border-t [&>*+*]:border-t-[#F4EFE7]" style={{ borderColor: C.line }}>
      {children}
    </div>
  );
}

/** 카드 안 한 줄: [앞 아이콘] 제목 + 한 줄 요약 … [값] › */
export function Row({
  lead, title, badge, sub, value, chevron = true, onClick, dim, children,
}: {
  lead?: ReactNode;
  title: ReactNode;
  badge?: string;
  sub?: ReactNode;
  value?: ReactNode;
  chevron?: boolean;
  onClick?: () => void;
  dim?: boolean;
  /** 오른쪽 끝에 넣을 것(스위치·스테퍼). 있으면 › 는 없다 */
  children?: ReactNode;
}) {
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1" style={dim ? { opacity: 0.55 } : undefined}>
        <b className="block truncate text-[15.5px] font-[650]">
          {title}
          {badge && (
            <span className="ml-1.5 inline-block rounded-full px-2 py-0.5 align-[2px] text-[12px] font-bold" style={{ background: '#FFF3D6', color: '#B7791F' }}>
              {badge}
            </span>
          )}
        </b>
        {sub != null && sub !== '' && (
          <span className="mt-0.5 block truncate text-[12.5px]" style={{ color: C.ink2 }}>
            {sub}
          </span>
        )}
      </span>
      {value != null && (
        <span className="text-[14.5px] tabular-nums" style={{ color: C.ink2 }}>
          {value}
        </span>
      )}
      {children}
      {chevron && !children && onClick && (
        <span aria-hidden className="text-[20px] leading-none" style={{ color: '#C9C0B6' }}>
          ›
        </span>
      )}
    </>
  );
  const cls = 'flex min-h-[54px] w-full items-center gap-3 px-3.5 py-2 text-left';
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** 입력칸 한 줄(라벨 + 입력) */
export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="px-3.5 py-2.5">
      <div className="mb-1.5 flex justify-between text-[12.5px] font-bold" style={{ color: C.ink3 }}>
        <span>{label}</span>
        {hint != null && (
          <em className="font-semibold not-italic" style={{ color: C.ink2 }}>
            {hint}
          </em>
        )}
      </div>
      {children}
    </div>
  );
}

export const inputCls = 'w-full bg-transparent text-[16px] font-semibold outline-none placeholder:font-medium placeholder:text-[#9A9088]';

export function TextInput({ value, onChange, maxLength, placeholder, autoFocus, label }: { value: string; onChange: (v: string) => void; maxLength?: number; placeholder?: string; autoFocus?: boolean; label: string }) {
  return <input aria-label={label} className={inputCls} value={value} maxLength={maxLength} placeholder={placeholder} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} />;
}

/** 켜짐/꺼짐 스위치 46×28 */
export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="relative h-7 w-[46px] shrink-0 rounded-full"
      style={{ background: on ? C.accent : '#E4DED6', opacity: disabled && !on ? 0.6 : 1 }}
    >
      <span className="absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow" style={{ left: on ? 21 : 3 }} />
    </button>
  );
}

/** −/+ 스테퍼(버튼 30×32) */
export function Stepper({ value, onMinus, onPlus, label, minusDisabled, plusDisabled }: { value: string; onMinus: () => void; onPlus: () => void; label: string; minusDisabled?: boolean; plusDisabled?: boolean }) {
  const btn = 'h-8 w-[30px] rounded-[10px] bg-[#F4F1EC] text-[18px] disabled:opacity-35';
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <button type="button" aria-label={`${label} 줄이기`} className={btn} style={{ color: C.ink2 }} onClick={onMinus} disabled={minusDisabled}>
        −
      </button>
      <b className="min-w-12 text-center text-[16px] tabular-nums">{value}</b>
      <button type="button" aria-label={`${label} 늘리기`} className={btn} style={{ color: C.ink2 }} onClick={onPlus} disabled={plusDisabled}>
        +
      </button>
    </span>
  );
}

/** 목록 맨 아래 점선 추가 버튼 */
export function AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-2.5 flex h-12 w-full items-center justify-center rounded-[14px] border-[1.5px] border-dashed bg-white text-[15px] font-bold" style={{ borderColor: '#D8CFC4', color: C.ink2 }}>
      {children}
    </button>
  );
}

/** 화면 맨 아래 지우기. 못 지우면 버튼 대신 이유 한 줄(회색) */
export function DangerZone({ label, reason, onClick }: { label: string; reason?: string | null; onClick: () => void }) {
  return reason ? (
    <p className="mt-[22px] mb-1 text-center text-[13px] font-medium" style={{ color: C.ink3 }}>
      {reason}
    </p>
  ) : (
    <button type="button" onClick={onClick} className="mx-auto mt-[22px] mb-1 block min-h-11 px-4 text-[14.5px] font-semibold" style={{ color: '#C2413C' }}>
      {label}
    </button>
  );
}

/** 앞 아이콘 타일 34×34 */
export function Tile({ bg, hatch, children }: { bg: string; hatch?: boolean; children: ReactNode }) {
  return (
    <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] text-[19px]" style={hatch ? { backgroundImage: TRAVEL_BG } : { background: bg }}>
      {children}
    </span>
  );
}

export const Dot = ({ color }: { color: string }) => <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />;

/** 이름 붙은 색 버튼(고른 것은 2.5px 진한 테두리) */
export function ColorButtons({ options, value, onChange }: { options: (Palette & { name: string })[]; value: string; onChange: (bg: string) => void }) {
  return (
    <div className="grid grid-cols-6 gap-1.5 px-3.5 pb-3" role="radiogroup" aria-label="색">
      {options.map((p) => {
        const on = p.bg.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={p.bg}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`색 ${p.name}`}
            onClick={() => onChange(p.bg)}
            className="h-9 rounded-[10px] text-[12px] font-bold"
            style={{ background: p.bg, color: p.inkStrong, outline: on ? `2.5px solid ${C.ink}` : undefined, outlineOffset: 1 }}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}
