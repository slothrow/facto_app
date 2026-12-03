// 시간표 맨 아래 "주말 숙제" 칸: 토 | 일 두 칸, 숙제 칩 2열 격자(최대 6개), 합계 분(DESIGN.md 화면 구성 5).
// 화면(눌러서 고르기)과 이미지(HarinPoster)가 같은 컴포넌트를 쓴다. 숙제가 늘어도 아래로 길어지지 않는다.
import { HARIN_COLORS, KIND_PALETTE } from './harinTheme.ts';
import { weekendVisible, type WeekendCard } from './weekendModel.ts';

export interface WeekendSizes {
  head: number;
  day: number;
  total: number;
  chip: number;
  min: number;
  /** 칸 테두리 굵기(px, 기본 1) */
  border?: number;
}
export const WEEKEND_PHONE: WeekendSizes = { head: 12.5, day: 13, total: 11, chip: 11, min: 8.5 };
export const WEEKEND_PC: WeekendSizes = { head: 14, day: 15, total: 12.5, chip: 13, min: 10.5 };
export const WEEKEND_POSTER: WeekendSizes = { head: 28, day: 30, total: 22, chip: 24, min: 18, border: 2 };
/** A4 인쇄(시안 harin_print_v1) */
export const WEEKEND_PRINT: WeekendSizes = { head: 13, day: 15, total: 12, chip: 11.5, min: 10, border: 1 };

export function WeekendBoard({ cards, sizes, onOpen, hiddenCount = 0, className = '', poster = false }: { cards: WeekendCard[]; sizes: WeekendSizes; onOpen?: () => void; hiddenCount?: number; className?: string; poster?: boolean }) {
  const s = sizes;
  const pal = KIND_PALETTE.study;
  return (
    <section aria-label="주말 숙제" className={className}>
      <div style={{ margin: `${s.head * 0.9}px 2px ${s.head * 0.5}px`, fontSize: s.head, fontWeight: poster ? 800 : 700, color: HARIN_COLORS.ink2, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span>주말 숙제</span>
        <em data-weekend-total style={{ fontStyle: 'normal', color: '#7A5A00', fontWeight: 800 }}>
          총 {cards.reduce((m, c) => m + c.total, 0)}분
        </em>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: s.chip * 0.55 }}>
        {cards.map((c) => {
          const { shown, more } = weekendVisible(c.chips);
          return (
            <div
              key={c.day}
              role={onOpen ? 'button' : undefined}
              tabIndex={onOpen ? 0 : undefined}
              aria-label={onOpen ? `${c.day === 6 ? '토' : '일'}요일 숙제 고르기` : undefined}
              onClick={onOpen}
              onKeyDown={(e) => {
                if (onOpen && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onOpen();
                }
              }}
              style={{ position: 'relative', background: HARIN_COLORS.surface, border: `${s.border ?? (poster ? 2 : 1)}px solid ${HARIN_COLORS.line}`, borderRadius: s.chip * 1.1, padding: s.chip * 0.75, cursor: onOpen ? 'pointer' : undefined, minHeight: s.chip * 4.2 }}
            >
              <b style={{ fontSize: s.day }}>{c.day === 6 ? '토' : '일'}</b>
              <span style={{ position: 'absolute', right: s.chip * 0.8, top: s.chip * 0.8, fontSize: s.total, fontWeight: poster ? 800 : 700, color: poster ? '#7A5A00' : pal.ink }}>{c.total > 0 ? `숙제 ${c.total}분` : ''}</span>
              {c.chips.length === 0 ? (
                <div style={{ marginTop: s.chip * 0.5, fontSize: s.chip, color: HARIN_COLORS.ink3 }}>{onOpen ? '눌러서 숙제 고르기' : '쉬는 날'}</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: s.chip * 0.4, marginTop: s.chip * 0.5 }}>
                  {shown.map((ch) => (
                    <span key={ch.key} data-line="weekend-chip" style={{ background: pal.bg, color: poster ? pal.inkStrong : pal.ink, borderRadius: s.chip * 0.65, fontSize: s.chip, fontWeight: poster ? 700 : 600, padding: `${s.chip * 0.36}px ${s.chip * 0.45}px`, whiteSpace: 'nowrap', overflow: 'hidden', letterSpacing: '-0.03em', ...(poster ? { display: 'flex', justifyContent: 'space-between', gap: 6 } : {}) }}>
                      {ch.name}
                      {ch.minutes ? <small style={{ fontSize: s.min, marginLeft: poster ? 0 : 2, fontWeight: poster ? 800 : undefined, opacity: poster ? 1 : 0.7 }}>{poster ? `${ch.minutes}분` : ch.minutes}</small> : null}
                    </span>
                  ))}
                  {more > 0 && (
                    <span style={{ background: '#F4F1EC', color: HARIN_COLORS.ink2, borderRadius: s.chip * 0.65, fontSize: s.chip, fontWeight: 600, padding: `${s.chip * 0.36}px ${s.chip * 0.45}px`, textAlign: 'center', whiteSpace: 'nowrap' }}>+{more}개</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {hiddenCount > 0 && onOpen && (
        <p style={{ marginTop: s.chip * 0.5, fontSize: s.min + 1, color: HARIN_COLORS.ink3 }}>숙제가 아닌 예전 주말 항목 {hiddenCount}개는 숨겨 두었어요(지우지 않았어요).</p>
      )}
    </section>
  );
}
