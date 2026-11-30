// 시간표 맨 아래 "토·일" 칸(SPEC_harin 22장). 토 | 일 두 칸을 한 줄로. 화면(눌러서 추가·고치기)과 이미지(HarinPoster)가 같은 컴포넌트를 쓴다.
import type { WeekendEntry } from './weekendModel.ts';

export interface WeekendDay {
  day: 6 | 7;
  label: string;
  date: string;
  entries: WeekendEntry[];
}

export function WeekendBoard({
  days,
  f,
  onAdd,
  onEntry,
  className = '',
}: {
  days: WeekendDay[];
  /** 글자 크기(px). 이름은 f, 시간·메모는 비율로 작게 */
  f: number;
  /** 있으면 칸을 눌러 항목 추가 */
  onAdd?: (day: 6 | 7) => void;
  /** 있으면 줄을 눌러 고치기(항목) / 숙제 체크 시트(숙제) */
  onEntry?: (day: 6 | 7, entry: WeekendEntry, date: string) => void;
  className?: string;
}) {
  const interactive = Boolean(onAdd);
  return (
    <section aria-label="토·일" className={`rounded-3xl bg-white/85 ${className}`} style={{ boxShadow: 'inset 0 0 0 2px #fde4ec', padding: f * 0.5 }}>
      <div className="grid grid-cols-2" style={{ gap: f * 0.5 }}>
        {days.map((d) => (
          <div
            key={d.day}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={interactive ? `${d.label}요일 항목 추가` : undefined}
            onClick={() => onAdd?.(d.day)}
            onKeyDown={(e) => {
              if (interactive && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onAdd?.(d.day);
              }
            }}
            className={`min-w-0 rounded-2xl bg-rose-50/60 ${interactive ? 'cursor-pointer active:bg-rose-100' : ''}`}
            style={{ padding: f * 0.45, minHeight: f * 3.2 }}
          >
            <div className="flex items-center justify-between text-rose-500" style={{ fontSize: f * 1.25, lineHeight: 1.2 }}>
              <span>{d.label}</span>
              {interactive && (
                <span aria-hidden className="rounded-full bg-white text-rose-400" style={{ fontSize: f * 1.1, lineHeight: 1, padding: `${f * 0.12}px ${f * 0.4}px` }}>
                  ＋
                </span>
              )}
            </div>
            {d.entries.length === 0 ? (
              <div className="text-stone-400" style={{ fontSize: f * 0.9, marginTop: f * 0.3 }}>
                {interactive ? '눌러서 추가' : '쉬는 날 🌿'}
              </div>
            ) : (
              <ul style={{ margin: `${f * 0.3}px 0 0`, padding: 0, listStyle: 'none' }}>
                {d.entries.map((e) => (
                  <li key={e.key} style={{ marginTop: f * 0.25 }}>
                    <div
                      role={onEntry ? 'button' : undefined}
                      tabIndex={onEntry ? 0 : undefined}
                      onClick={(ev) => {
                        if (!onEntry) return;
                        ev.stopPropagation();
                        onEntry(d.day, e, d.date);
                      }}
                      onKeyDown={(ev) => {
                        if (onEntry && (ev.key === 'Enter' || ev.key === ' ')) {
                          ev.preventDefault();
                          ev.stopPropagation();
                          onEntry(d.day, e, d.date);
                        }
                      }}
                      className={`rounded-xl ${e.done ? 'text-stone-400 line-through' : 'text-stone-800'} ${onEntry ? 'active:brightness-95' : ''}`}
                      style={{ backgroundColor: `${e.color}`, padding: `${f * 0.2}px ${f * 0.4}px`, fontSize: f, lineHeight: 1.2, overflowWrap: 'anywhere', wordBreak: 'keep-all', minHeight: onEntry ? 44 : undefined }}
                    >
                      {e.kind === 'homework' ? (e.done ? '✅ ' : '') : ''}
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
        ))}
      </div>
    </section>
  );
}
