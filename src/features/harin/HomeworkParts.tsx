// 하린이 숙제 화면 조각(SPEC_harin 15장): 날짜별 체크 목록, 주간 배지, 날짜 시트. (11단계: "오늘의 숙제" 카드는 없앴다)
// 체크는 부모가 한다. 날짜별로 kid_homework_checks에 저장한다.
import { useRoster } from '../../app/RosterContext.tsx';
import { BottomSheet } from '../../components/ui.tsx';
import { weekdayOf } from '../../engine/dates.ts';
import {
  homeworksForDate,
  isHomeworkDone,
  homeworkMemoOn,
} from '../../engine/harin/index.ts';
import type { KidHomeworkCheckRow, KidHomeworkRow } from '../../storage/rosterTypes.ts';
import { WEEKDAY_LABEL } from './harinModel.ts';

const dayName = (date: string) => `${WEEKDAY_LABEL[weekdayOf(date)] ?? ''}요일`;
const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

/** 숙제 계산·체크 저장을 한곳에 모은 훅. 학원 숙제는 대표 시간표만 본다 */
export function useKidHomework() {
  const { roster, mutate } = useRoster();
  const homeworks = roster.kidHomeworks;
  const checks = roster.kidHomeworkChecks;

  const forDate = (date: string) => homeworksForDate(date, homeworks);
  const isDone = (date: string, id: string) => isHomeworkDone(checks, date, id);
  const doneCount = (date: string) => forDate(date).filter((h) => isDone(date, h.id)).length;

  const toggle = (date: string, hw: KidHomeworkRow) => {
    const exists = checks.find((c) => c.date === date && c.homeworkId === hw.id);
    void mutate(
      exists
        ? { remove: { kidHomeworkChecks: [exists] } }
        : { upsert: { kidHomeworkChecks: [{ date, homeworkId: hw.id, doneAt: new Date().toISOString() } satisfies KidHomeworkCheckRow] } },
      '',
    );
  };

  return { homeworks, forDate, isDone, doneCount, toggle };
}
export type KidHomework = ReturnType<typeof useKidHomework>;

/** 체크 목록. 체크하면 취소선 */
export function HomeworkChecklist({ date, hw, size = 'normal', onEdit }: { date: string; hw: KidHomework; size?: 'normal' | 'small'; onEdit?: (h: KidHomeworkRow) => void }) {
  const items = hw.forDate(date);
  if (items.length === 0) return <p className="font-sans text-base text-stone-500">이 날은 숙제가 없어요 🎈</p>;
  return (
    <ul className={size === 'small' ? 'space-y-1' : 'space-y-1.5'}>
      {items.map((h) => (
        <HomeworkRow key={h.id} date={date} item={h} hw={hw} small={size === 'small'} onEdit={onEdit} />
      ))}
    </ul>
  );
}

function HomeworkRow({ date, item, hw, small, onEdit }: { date: string; item: KidHomeworkRow; hw: KidHomework; small?: boolean; onEdit?: (h: KidHomeworkRow) => void }) {
  const done = hw.isDone(date, item.id);
  return (
    <li className="flex items-center gap-1">
      <label className={`flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-2xl px-2 ${done ? 'bg-emerald-50/60' : 'active:bg-sky-50'}`}>
        <input type="checkbox" className="h-6 w-6 shrink-0 accent-rose-500" checked={done} onChange={() => hw.toggle(date, item)} />
        <span className={`min-w-0 flex-1 ${small ? 'text-base' : 'text-lg'} ${done ? 'text-stone-400 line-through' : ''}`}>
          <span className="mr-1">{item.emoji}</span>
          {item.name}
          {homeworkMemoOn(item, date) && <span className="ml-1.5 font-sans text-sm text-sky-700">{homeworkMemoOn(item, date)}</span>}
        </span>
        {item.minutes ? <span className="shrink-0 font-sans text-sm text-stone-400">{item.minutes}분</span> : null}
      </label>
      {onEdit && (
        <button type="button" aria-label={`${item.name} 숙제 고치기`} onClick={() => onEdit(item)} className="h-11 w-11 shrink-0 rounded-full text-xl active:bg-stone-100">
          ✏️
        </button>
      )}
    </li>
  );
}

/** 그날 숙제 패널(하루 보기·숙제 블록 상세) */
export function HomeworkPanel({ date, hw, title, onEdit }: { date: string; hw: KidHomework; title?: string; onEdit?: (h: KidHomeworkRow) => void }) {
  const items = hw.forDate(date);
  const done = hw.doneCount(date);
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm">
      <h2 className="mb-1 flex items-baseline gap-2 text-xl text-sky-600">
        <span>✏️ {title ?? `${md(date)} 숙제`}</span>
        {items.length > 0 && (
          <span className="font-sans text-sm text-stone-400">
            {done}/{items.length}
          </span>
        )}
      </h2>
      <HomeworkChecklist date={date} hw={hw} onEdit={onEdit} />
      {items.length > 0 && done === items.length && <p className="mt-2 rounded-2xl bg-emerald-100 py-2 text-center text-lg text-emerald-700">숙제 끝! 🎉</p>}
    </div>
  );
}

/** 주간 요일 머리글 아래 배지: ✏️3 / 다 했으면 ✅. 눌러서 그날 숙제 시트 */
export function HomeworkBadge({ date, hw, onOpen }: { date: string; hw: KidHomework; onOpen: (date: string) => void }) {
  const total = hw.forDate(date).length;
  if (total === 0) return null;
  const left = total - hw.doneCount(date);
  return (
    <button
      type="button"
      onClick={() => onOpen(date)}
      aria-label={`${md(date)} 숙제 ${total}개 중 ${left}개 남음`}
      className={`mx-auto mt-0.5 block min-h-6 rounded-full px-1.5 font-sans text-xs font-semibold leading-6 ${left === 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}
    >
      {left === 0 ? '✅' : `✏️${left}`}
    </button>
  );
}

export function HomeworkDaySheet({ date, hw, onEdit, onClose }: { date: string; hw: KidHomework; onEdit?: (h: KidHomeworkRow) => void; onClose: () => void }) {
  return (
    <BottomSheet title={`${md(date)} (${dayName(date)}) 숙제`} onClose={onClose}>
      <div className="font-jua">
        <HomeworkChecklist date={date} hw={hw} onEdit={onEdit} />
      </div>
    </BottomSheet>
  );
}

export interface WeekStripDay {
  weekday: number;
  date: string;
  entries: { homework: KidHomeworkRow; done: boolean; memo: string | null; /** 붙은 블록 이름(없으면 시간표에 붙일 블록이 없는 것) */ place: string | null }[];
}

/**
 * 시간표 위 "해야 할 숙제": 월~금 요일마다 그날 숙제를 한 줄로. 숙제 화면에서 정한 "하는 날"과 시간표 블록을 이어 준다.
 * 칩을 누르면 체크, 📍는 시간표에서 그 숙제가 붙은 일정(도서관/공부 등).
 */
export function HomeworkWeekStrip({
  days,
  todayWeekday,
  onToggle,
  onEdit,
  onRegister,
  hasAny,
}: {
  days: WeekStripDay[];
  todayWeekday: number;
  onToggle: (date: string, h: KidHomeworkRow) => void;
  onEdit: (h: KidHomeworkRow) => void;
  onRegister: () => void;
  hasAny: boolean;
}) {
  if (!hasAny) {
    return (
      <section className="mb-3 rounded-3xl bg-white p-4 shadow-sm">
        <h2 className="text-xl text-sky-600 md:text-2xl">✏️ 해야 할 숙제</h2>
        <p className="mt-1 font-sans text-base text-stone-500">숙제를 등록하고 하는 요일을 정하면 여기와 시간표에 자동으로 떠요.</p>
        <button type="button" onClick={onRegister} className="mt-2 h-11 rounded-full bg-sky-100 px-5 text-lg text-sky-700 active:bg-sky-200">
          숙제 등록하기
        </button>
      </section>
    );
  }
  return (
    <section className="mb-3 rounded-3xl bg-white p-3 shadow-sm md:p-4" aria-label="해야 할 숙제">
      <h2 className="mb-1 flex items-baseline gap-2 text-xl text-sky-600 md:text-2xl">
        <span className="whitespace-nowrap">✏️ 해야 할 숙제</span> <span className="hidden font-sans text-sm text-stone-400 sm:inline">눌러서 체크 · 📍는 시간표에서 하는 곳</span>
      </h2>
      <ul className="space-y-1">
        {days.map((d) => (
          <li key={d.weekday} className={`flex items-start gap-2 rounded-2xl px-1 py-0.5 ${d.weekday === todayWeekday ? 'bg-rose-50' : ''}`}>
            <span className="mt-1.5 w-7 shrink-0 text-center text-lg text-rose-500 md:text-xl">{WEEKDAY_LABEL[d.weekday]}</span>
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {d.entries.length === 0 ? (
                <span className="mt-1.5 font-sans text-base text-stone-400">숙제 없음</span>
              ) : (
                d.entries.map((e) => (
                  <span key={e.homework.id} className={`flex min-h-11 items-center rounded-full border-2 text-base md:text-lg ${e.done ? 'border-emerald-200 bg-emerald-50 text-stone-400 line-through' : 'border-sky-200 bg-sky-50 text-stone-800'}`}>
                    <button type="button" aria-pressed={e.done} aria-label={`${e.homework.name} ${e.done ? '체크 풀기' : '했어요 체크'}`} onClick={() => onToggle(d.date, e.homework)} className="flex min-h-11 items-center gap-1 pr-1 pl-3">
                      <span>{e.done ? '✅' : '⬜'}</span>
                    </button>
                    <button type="button" onClick={() => onEdit(e.homework)} className="min-h-11 min-w-0 pr-3 text-left leading-tight">
                      {e.homework.emoji} {e.homework.name}
                      {e.memo && <span className="ml-1 font-sans text-sm text-sky-700 no-underline">{e.memo}</span>}
                      {e.place && <span className="ml-1 font-sans text-xs text-stone-500 no-underline">📍{e.place}</span>}
                    </button>
                  </span>
                ))
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
