// 반 화면: 기본은 한 페이지 주간 시간표(TimetableGrid), [목록]으로 바꾸면 요일별 반 목록(경고 배지 자세히).
// 주소: #/roster/classes(시간표), #/roster/classes/list(목록)
import { useMemo, useState } from 'react';
import { navigate } from '../../../app/router.ts';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { PlusIcon } from '../../../components/icons.tsx';
import { Button, Card } from '../../../components/ui.tsx';
import { isClassActive } from '../../../engine/classTime.ts';
import { hhmm12 } from '../../../engine/timeFmt.ts';
import { schoolYearOf } from '../../../engine/grade.ts';
import type { ClassRow, RosterData } from '../../../storage/rosterTypes.ts';
import { waitlistMatchesForClass } from '../waitlist/waitlistModel.ts';
import {
  CAPACITY,
  CLASS_WEEKDAYS,
  WEEKDAY_NAMES,
  classBadges,
  classGradeLabel,
  classHeadcount,
  compareClasses,
  rosterSummary,
  timetableChangeDates,
  timetableClasses,
} from '../rosterModel.ts';
import { ClassForm } from './ClassForm.tsx';
import { useAppData } from '../../../app/AppDataContext.tsx';
import { formatProgress } from '../../../engine/curriculum.ts';
import type { SessionLabel } from '../../../engine/types.ts';
import { classProgressNow, courseMonthLabel, curriculumOf, currentSessionByWeekday } from '../../curriculum/curriculumModel.ts';
import { TimetableGrid } from './TimetableGrid.tsx';

export function ClassListView({ mode }: { mode?: string }) {
  const { roster } = useRoster();
  const today = todayStr();
  const [adding, setAdding] = useState(false);
  const [showClosed, setShowClosed] = useState(false);
  const timetable = mode !== 'list';
  const [asOf, setAsOf] = useState<string | undefined>(undefined);
  const changeDates = useMemo(() => timetableChangeDates(roster.classes, today), [roster.classes, today]);
  const view = asOf && changeDates.includes(asOf) ? asOf : undefined;
  const shown = useMemo(() => timetableClasses(roster.classes, today, view), [roster.classes, today, view]);

  const active = useMemo(() => roster.classes.filter((c) => isClassActive(c, today)).sort(compareClasses), [roster.classes, today]);
  const closed = roster.classes.filter((c) => !isClassActive(c, today)).sort(compareClasses);

  return (
    <div className="space-y-4">
      <NewSchoolYearNotice today={today} hasClasses={active.length > 0} />

      <div className="flex items-center gap-3">
        <GradeLegend />
        <Button className="ml-auto flex items-center gap-1 px-3" onClick={() => setAdding(true)} aria-label="반 추가">
          <PlusIcon className="h-5 w-5" /> 반
        </Button>
      </div>

      {active.length === 0 && (
        <Card>
          <p className="text-[15px] text-ink2">아직 반이 없어요. 위의 [반]을 눌러 만들어 주세요.</p>
        </Card>
      )}

      {changeDates.length > 0 && (
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="어느 날짜 시간표">
          <span className="mr-1 text-[13px] text-ink2">시간표 바뀜</span>
          {[undefined, ...changeDates].map((dt) => (
            <button
              key={dt ?? 'now'}
              type="button"
              role="tab"
              aria-selected={view === dt}
              onClick={() => setAsOf(dt)}
              className={`h-11 rounded-ctl border px-3 text-[13px] font-bold ${view === dt ? 'border-pri bg-pri text-white' : 'border-line bg-surface text-ink2'}`}
            >
              {dt ? `${Number(dt.slice(5, 7))}/${Number(dt.slice(8, 10))}부터` : '지금'}
            </button>
          ))}
        </div>
      )}

      {timetable ? <TimetableGrid classes={shown} asOf={view} /> : <ClassList classes={view ? shown : active} roster={roster} today={view ?? today} />}
      {timetable && <SummaryLine roster={roster} classes={shown} today={view ?? today} />}
      {!timetable && (
        <Button className="w-full" onClick={() => navigate('/roster/progress-import')}>
          진도 일괄 입력
        </Button>
      )}

      {closed.length > 0 && (
        <div>
          <Button variant="ghost" className="w-full text-ink3" onClick={() => setShowClosed((v) => !v)}>
            폐반한 반 {closed.length}개 {showClosed ? '숨기기' : '보기'}
          </Button>
          {showClosed && <ClassList classes={closed} roster={roster} today={today} muted />}
        </div>
      )}

      {adding && <ClassForm onClose={() => setAdding(false)} />}
    </div>
  );
}

/** 학년 색 범례(7세·초1·초2·초3) */
function GradeLegend() {
  const items = [
    ['7세', 'bg-g0 border-g0-edge'],
    ['초1', 'bg-g1 border-g1-edge'],
    ['초2', 'bg-g2 border-g2-edge'],
    ['초3', 'bg-g3 border-g3-edge'],
  ];
  return (
    <div className="flex gap-2.5 text-[12px] text-ink2">
      {items.map(([t, c]) => (
        <span key={t} className="inline-flex items-center">
          <i className={`mr-1 inline-block h-[11px] w-[11px] rounded-[3px] border ${c}`} />
          {t}
        </span>
      ))}
    </div>
  );
}

/** 시간표 맨 아래 가운데 한 줄: 반 16 · 학생 49 · 빈자리 15 · 대기 2(대기만 빨강) */
function SummaryLine({ roster, classes, today }: { roster: RosterData; classes: ClassRow[]; today: string }) {
  const n = rosterSummary(roster, classes, today);
  return (
    <p className="mt-2 text-center text-[13px] text-ink2">
      반 {n.classes} · 학생 {n.students} · 빈자리 {n.vacancies}
      {n.waiting > 0 && (
        <>
          {' '}
          · <b className="font-extrabold text-danger">대기 {n.waiting}</b>
        </>
      )}
    </p>
  );
}

function ClassList({ classes, roster, today, muted }: { classes: ClassRow[]; roster: RosterData; today: string; muted?: boolean }) {
  const { data } = useAppData();
  const current = useMemo(() => currentSessionByWeekday(data, today), [data, today]);
  return (
    <div className="space-y-4">
      {CLASS_WEEKDAYS.map((wd) => {
        const list = classes.filter((c) => c.weekday === wd);
        if (list.length === 0) return null;
        return (
          <section key={wd}>
            <h2 className="mb-2 px-1 text-base font-bold text-ink2">{WEEKDAY_NAMES[wd]}요일</h2>
            <ul className="overflow-hidden rounded-2xl border border-line bg-white">
              {list.map((c) => (
                <li key={c.id} className="border-b border-line2 last:border-b-0">
                  <ClassRowButton cls={c} roster={roster} today={today} muted={muted} current={current} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function ClassRowButton({
  cls,
  roster,
  today,
  muted,
  current,
}: {
  cls: ClassRow;
  roster: RosterData;
  today: string;
  muted?: boolean;
  current: Map<number, SessionLabel>;
}) {
  const { data } = useAppData();
  const now = classProgressNow(roster, cls, current);
  const count = classHeadcount(roster, cls.id, today);
  const badges = classBadges(roster, cls, today);
  const waiting = muted ? 0 : waitlistMatchesForClass(roster, cls, today).length;
  return (
    <button
      type="button"
      onClick={() => navigate(`/roster/class/${cls.id}`)}
      className={`flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-bg ${muted ? 'opacity-60' : ''}`}
    >
      <div className="min-w-0 flex-1">
        <div className="text-base font-semibold text-ink">
          {hhmm12(cls.startTime)} <span className="text-pri">{classGradeLabel(cls, today)}</span>
          {cls.alias && <span className="ml-1 text-ink2">{cls.alias}</span>}
        </div>
        {!muted && (
          <div className={`text-sm ${now.progress.kind === 'unset' ? 'text-amber-700' : 'text-ink2'}`}>
            진도 <b>{formatProgress(now.progress, curriculumOf(data))}</b>
            {now.session && now.progress.kind !== 'unset' && <> · {courseMonthLabel(now.session.courseMonth)}</>}
          </div>
        )}
        <div className="mt-0.5 flex flex-wrap gap-1">
          {badges.map((b) => (
            <span key={b.kind} className="rounded-full bg-amber-100 px-2 py-0.5 text-sm text-amber-900">
              {b.text}
            </span>
          ))}
          {waiting > 0 && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sm text-sky-900">대기 {waiting}</span>}
          {muted && cls.closedOn && <span className="text-sm text-ink3">{cls.closedOn} 폐반</span>}
        </div>
      </div>
      <span className={`shrink-0 text-lg font-bold ${count > CAPACITY ? 'text-danger' : 'text-ink2'}`}>
        {count}/{CAPACITY}
      </span>
    </button>
  );
}

/** 3월(새 학년도)에 한 번만 보여 주는 안내. 이 기기에서 닫으면 그 학년도에는 다시 안 뜬다 */
function NewSchoolYearNotice({ today, hasClasses }: { today: string; hasClasses: boolean }) {
  const year = schoolYearOf(today);
  const key = `facto-app:schoolYearNotice:${year}`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  if (!hasClasses || today.slice(5, 7) !== '03' || dismissed) return null;
  const close = () => {
    try {
      window.localStorage.setItem(key, '1');
    } catch {
      /* 저장이 안 돼도 이번 화면에서는 닫는다 */
    }
    setDismissed(true);
  };
  return (
    <div className="flex items-start gap-2 rounded-2xl bg-sky-50 p-4 text-base text-sky-900">
      <p className="flex-1">새 학년도({year})로 바뀌었습니다. 반 학년이 한 학년씩 올라갔으니 확인하세요.</p>
      <Button variant="ghost" onClick={close} className="shrink-0">
        확인
      </Button>
    </div>
  );
}

