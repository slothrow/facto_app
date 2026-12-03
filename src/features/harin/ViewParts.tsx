// 하린 시간표 보기 방식: [주 | 하루] 전환, 요일 칩, 하루 시간순 목록(체크 없음), 좌우 스와이프.
import { useState } from 'react';
import { shortTime } from '../../engine/classTime.ts';
import { KID_WEEKDAYS } from '../../engine/harin/index.ts';
import { HARIN_COLORS, TRAVEL_BG } from './harinTheme.ts';
import { WEEKDAY_LABEL } from './harinModel.ts';

export type HarinView = 'week' | 'day';
const VIEW_KEY = 'facto-app:harin-view';

/** 마지막에 고른 보기(기본 주). 저장소를 못 쓰면 주 */
export function loadView(): HarinView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'day' ? 'day' : 'week';
  } catch {
    return 'week';
  }
}

export function saveView(v: HarinView) {
  try {
    localStorage.setItem(VIEW_KEY, v);
  } catch {
    /* 저장 못 해도 화면은 그대로 */
  }
}

/** [주 | 하루] 전환 */
export function ViewToggle({ view, onChange }: { view: HarinView; onChange: (v: HarinView) => void }) {
  return (
    <div className="inline-flex rounded-full border bg-white p-[3px]" style={{ borderColor: HARIN_COLORS.line }} role="tablist" aria-label="보기 방식">
      {(
        [
          ['week', '주'],
          ['day', '하루'],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={view === id}
          onClick={() => onChange(id)}
          className="min-h-9 rounded-full px-3.5 text-[13px] font-semibold"
          style={view === id ? { background: HARIN_COLORS.ink, color: '#fff' } : { color: HARIN_COLORS.ink2 }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** 하루 보기의 요일 칩 */
export function DayChips({ day, todayWd, onChange }: { day: number; todayWd: number; onChange: (wd: number) => void }) {
  return (
    <div className="mb-2 grid grid-cols-5 gap-1.5" role="tablist" aria-label="요일">
      {KID_WEEKDAYS.map((wd) => (
        <button
          key={wd}
          type="button"
          role="tab"
          aria-selected={day === wd}
          onClick={() => onChange(wd)}
          className="h-11 rounded-xl border text-[16px] font-semibold"
          style={day === wd ? { background: HARIN_COLORS.ink, color: '#fff', borderColor: HARIN_COLORS.ink } : { borderColor: HARIN_COLORS.line, color: wd === todayWd ? HARIN_COLORS.accent : HARIN_COLORS.ink2, background: '#fff' }}
        >
          {WEEKDAY_LABEL[wd]}
        </button>
      ))}
    </div>
  );
}

export interface DayRow {
  key: string;
  travel: boolean;
  startTime: string;
  endTime: string;
  /** 원래 이름(긴 이름 그대로) */
  name: string;
  place: string | null;
  /** 이 일정에 들어간 숙제(원래 이름 + 분) */
  homeworks: { name: string; minutes: number | null; memo?: string | null }[];
}

/** 하루 보기의 시간순 목록. 체크는 없다 */
export function DayList({ rows, weekday, isToday }: { rows: DayRow[]; weekday: number; isToday: boolean }) {
  return (
    <section className="rounded-2xl border bg-white p-4" style={{ borderColor: HARIN_COLORS.line }} aria-label="하루 일정 목록">
      <h2 className="mb-2 text-[17px] font-bold" style={{ color: HARIN_COLORS.accent }}>
        {isToday ? `오늘(${WEEKDAY_LABEL[weekday]})` : `${WEEKDAY_LABEL[weekday]}요일`} 일정
      </h2>
      {rows.length === 0 ? (
        <p className="text-[15px]" style={{ color: HARIN_COLORS.ink3 }}>
          일정이 없어요.
        </p>
      ) : (
        <ol className="space-y-2">
          {rows.map((r) => (
            <li key={r.key} className="flex gap-2 text-[15px]">
              <span className="w-12 shrink-0 text-right tabular-nums" style={{ color: HARIN_COLORS.ink3 }}>
                {shortTime(r.startTime)}
              </span>
              {r.travel ? (
                <span className="rounded-md px-2 text-[13px]" style={{ background: TRAVEL_BG, color: HARIN_COLORS.ink3 }}>
                  이동
                </span>
              ) : (
                <span className="min-w-0">
                  <b>{r.name}</b> <span className="text-[13px]" style={{ color: HARIN_COLORS.ink3 }}>({shortTime(r.startTime)}~{shortTime(r.endTime)})</span>
                  {r.place && <span className="text-[13px]" style={{ color: HARIN_COLORS.ink3 }}> · {r.place}</span>}
                  {r.homeworks.map((h, i) => (
                    <span key={i} className="block text-[13.5px]" style={{ color: HARIN_COLORS.ink2 }}>
                      · {h.name}
                      {h.minutes ? ` ${h.minutes}분` : ''}
                      {h.memo ? ` · ${h.memo}` : ''}
                    </span>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** 좌우 스와이프로 요일을 바꾸는 터치 핸들러(끌기 중이면 무시) */
export function useSwipe(onSwipe: (dir: -1 | 1) => void, blocked: () => boolean) {
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => setStart({ x: e.touches[0].clientX, y: e.touches[0].clientY }),
    onTouchEnd: (e: React.TouchEvent) => {
      if (!start || blocked()) return setStart(null);
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      setStart(null);
      if (Math.abs(dx) > 70 && Math.abs(dy) < 40) onSwipe(dx < 0 ? 1 : -1);
    },
  };
}
