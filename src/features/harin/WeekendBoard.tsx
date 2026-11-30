// 시간표 맨 아래 "주말(토/일)" 칸(SPEC_harin 26장). 토·일을 나누지 않고 한 칸으로 합쳤다. 화면(눌러서 추가·고치기)과 이미지(HarinPoster)가 같은 컴포넌트를 쓴다.
import type { WeekendEntry } from './weekendModel.ts';

export function WeekendBoard({
  entries,
  f,
  onAdd,
  onEntry,
  className = '',
}: {
  entries: WeekendEntry[];
  /** 글자 크기(px). 이름은 f, 시간·메모는 비율로 작게 */
  f: number;
  /** 있으면 칸을 눌러 추가(숙제 고르기 · 직접 적기) */
  onAdd?: () => void;
  /** 있으면 줄을 눌러 고치기(항목) / 숙제 시트(숙제) */
  onEntry?: (entry: WeekendEntry) => void;
  className?: string;
}) {
  const interactive = Boolean(onAdd);
  return (
    <section aria-label="주말(토/일)" className={`rounded-3xl bg-white/85 ${className}`} style={{ boxShadow: 'inset 0 0 0 2px #fde4ec', padding: f * 0.5 }}>
      <div
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={interactive ? '주말 항목 추가' : undefined}
        onClick={() => onAdd?.()}
        onKeyDown={(e) => {
          if (interactive && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onAdd?.();
          }
        }}
        className={`min-w-0 rounded-2xl bg-rose-50/60 ${interactive ? 'cursor-pointer active:bg-rose-100' : ''}`}
        style={{ padding: f * 0.45, minHeight: f * 3.2 }}
      >
        <div className="flex items-center justify-between text-rose-500" style={{ fontSize: f * 1.25, lineHeight: 1.2 }}>
          <span>
            주말 <span style={{ fontSize: f * 0.9 }}>(토/일)</span>
          </span>
          {interactive && (
            <span aria-hidden className="rounded-full bg-white text-rose-400" style={{ fontSize: f * 1.1, lineHeight: 1, padding: `${f * 0.12}px ${f * 0.5}px` }}>
              ＋ 추가
            </span>
          )}
        </div>
        {entries.length === 0 ? (
          <div className="text-stone-400" style={{ fontSize: f * 0.9, marginTop: f * 0.3 }}>
            {interactive ? '눌러서 숙제를 고르거나 적어요' : '쉬는 날 🌿'}
          </div>
        ) : (
          <ul style={{ margin: `${f * 0.3}px 0 0`, padding: 0, listStyle: 'none' }}>
            {entries.map((e) => (
              <li key={e.key} style={{ marginTop: f * 0.25 }}>
                <div
                  role={onEntry ? 'button' : undefined}
                  tabIndex={onEntry ? 0 : undefined}
                  onClick={(ev) => {
                    if (!onEntry) return;
                    ev.stopPropagation();
                    onEntry(e);
                  }}
                  onKeyDown={(ev) => {
                    if (onEntry && (ev.key === 'Enter' || ev.key === ' ')) {
                      ev.preventDefault();
                      ev.stopPropagation();
                      onEntry(e);
                    }
                  }}
                  className={`rounded-xl ${e.done ? 'text-stone-400 line-through' : 'text-stone-800'} ${onEntry ? 'active:brightness-95' : ''}`}
                  style={{ backgroundColor: e.color, padding: `${f * 0.2}px ${f * 0.4}px`, fontSize: f, lineHeight: 1.25, overflowWrap: 'anywhere', wordBreak: 'keep-all', minHeight: onEntry ? 44 : undefined }}
                >
                  <span className="text-rose-500" style={{ fontSize: f * 0.75, marginRight: f * 0.3 }}>
                    {e.dayLabel}
                  </span>
                  {e.kind === 'homework' && e.done ? '✅ ' : ''}
                  {e.emoji} {e.title}
                  {e.when && (
                    <span className="text-stone-500" style={{ fontSize: f * 0.75, marginLeft: f * 0.3 }}>
                      {e.when}
                    </span>
                  )}
                  {e.memo && (
                    <span className={e.kind === 'homework' ? 'text-sky-700' : 'text-stone-600'} style={{ fontSize: f * 0.75, marginLeft: f * 0.3 }}>
                      {e.memo}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
