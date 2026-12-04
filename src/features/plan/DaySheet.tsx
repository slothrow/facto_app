// 날짜 시트(시안 v3~v5·v9): 머리(날짜 + 회차 칩) → 정규수업(반 카드, 누르면 명단 + 그 반 체험) → 체험수업 → 토요 보강 → 휴원·행사 → "이 날에 대해"(접힘).
// 휴강·진도 직접 정하기·휴원 추가·공휴일 수업 켜기의 영향은 글 목록 대신 그림(ImpactPicture)으로 보여 준다.
import { useMemo, useState, type ReactNode } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { useRoster } from '../../app/RosterContext.tsx';
import { deleteClosure, isConfirmedMonth, makeupDaysOf, setHolidayIgnored, setMakeup, setPin, setSkip, upsertClosure } from '../../app/mutations.ts';
import { ClassChip, gradeTone } from '../../components/ClassChip.tsx';
import { ClosureForm } from '../../components/ClosureForm.tsx';
import { ChevronLeft, ChevronRight, PlusIcon } from '../../components/icons.tsx';
import { BottomSheet, Button, Field, SectionLabel, Toggle, inputClass } from '../../components/ui.tsx';
import { WEEK_COLORS } from '../../components/weekColors.ts';
import { shortTime } from '../../engine/classTime.ts';
import { addMonthsYm, monthOf, monthsBetween } from '../../engine/dates.ts';
import { classGradeCodeOn } from '../../engine/grade.ts';
import { WEEKDAY_NAMES, formatLabel, monthName } from '../../engine/label.ts';
import type { WeekNo } from '../../engine/types.ts';
import type { AppData, ClosureRow } from '../../storage/types.ts';
import { classesOnDate } from '../attendance/attendanceModel.ts';
import { classGradeLabel, classMembersOn } from '../roster/rosterModel.ts';
import { ImpactBody } from './ImpactPicture.tsx';
import { SaturdayMakeup, makeupLine } from './SaturdayMakeup.tsx';
import { TrialCards } from './TrialCards.tsx';
import { holidayInfo, impactDiagram } from './planModel.ts';

type View =
  | { kind: 'main' }
  | { kind: 'impact'; title: string; next: AppData; applyLabel: string; message: string; danger?: boolean }
  | { kind: 'closure'; initial: Partial<ClosureRow> }
  | { kind: 'event'; initial: Partial<ClosureRow> }
  | { kind: 'pin' };

const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

export function DaySheet({ date, onClose }: { date: string; onClose: () => void }) {
  const { data, commit } = useAppData();
  const { roster } = useRoster();
  const [view, setView] = useState<View>({ kind: 'main' });
  const [foldOpen, setFoldOpen] = useState(false);

  const day = useMemo(() => classesOnDate(data, roster, date), [data, roster, date]);
  const cell = day.cell;
  const ym = monthOf(date);
  const locked = isConfirmedMonth(data, ym);
  const holiday = holidayInfo(data, date);
  const title = `${Number(ym.slice(5))}월 ${Number(date.slice(8))}일 (${WEEKDAY_NAMES[cell.weekday]})`;
  const weekChip = cell.status === 'session' && cell.session ? cell.session : null;
  const makeupDay = cell.status === 'makeup';
  const events = data.closures.filter((c) => c.kind === 'event' && c.startDate <= date && date <= c.endDate);
  const closure = data.closures.find((c) => c.kind === 'closed' && c.startDate <= date && date <= c.endDate && (!c.weekdays || c.weekdays.length === 0 || c.weekdays.includes(cell.weekday)));
  const bookings = roster.makeupBookings.filter((b) => b.date === date);
  const isWeekday = cell.weekday >= 1 && cell.weekday <= 5;
  const trackActive = (data.settings.operatingWeekdays as number[]).includes(cell.weekday);
  const override = data.sessionOverrides.find((o) => o.date === date);
  const canChange = isWeekday && trackActive && !locked && (cell.status === 'session' || cell.status === 'skipped');

  const back = () => setView({ kind: 'main' });
  const toImpact = (label: string, next: AppData, applyLabel: string, message: string, opts: { danger?: boolean } = {}) =>
    setView({ kind: 'impact', title: `${title} ${label}`, next, applyLabel, message, ...opts });

  // ---- 그림 보기 ----
  if (view.kind === 'impact') {
    const diagram = impactDiagram(data, view.next, date);
    return (
      <BottomSheet
        title={
          <>
            <BackButton onClick={back} />
            {view.title}
          </>
        }
        onClose={onClose}
      >
        <ImpactBody
          diagram={diagram}
          applyLabel={view.applyLabel}
          danger={view.danger}
          onCancel={back}
          onApply={async () => {
            if (await commit(view.next, view.message)) onClose();
          }}
        />
      </BottomSheet>
    );
  }

  // ---- 휴원 추가·고치기 ----
  if (view.kind === 'closure') {
    const editing = Boolean(view.initial.id);
    return (
      <BottomSheet title={<><BackButton onClick={back} />{editing ? '휴원 고치기' : '여기서부터 휴원 추가'}</>} onClose={onClose}>
        <ClosureForm
          kindFixed="closed"
          initial={view.initial}
          submitLabel="그림으로 보기"
          onCancel={back}
          onSubmit={(row) => toImpact(editing ? '휴원 고치기' : '휴원 추가', upsertClosure(data, row), editing ? '저장' : '휴원 추가', editing ? '휴원을 고쳤어요' : '휴원을 추가했어요')}
        />
        {editing && (
          <Button variant="ghost" className="mt-2 w-full !text-danger" onClick={() => toImpact('휴원 지우기', deleteClosure(data, view.initial.id!), '지우기', '휴원을 지웠어요', { danger: true })}>
            이 휴원 지우기
          </Button>
        )}
      </BottomSheet>
    );
  }

  // ---- 행사 메모 추가·고치기 ----
  if (view.kind === 'event') {
    const editing = Boolean(view.initial.id);
    return (
      <BottomSheet title={<><BackButton onClick={back} />{editing ? '행사 고치기' : '행사 메모'}</>} onClose={onClose}>
        <ClosureForm
          kindFixed="event"
          initial={view.initial}
          submitLabel="저장"
          onCancel={back}
          onSubmit={async (row) => {
            if (await commit(upsertClosure(data, row), editing ? '행사를 고쳤어요' : '행사를 추가했어요')) back();
          }}
        />
        {editing && (
          <Button
            variant="ghost"
            className="mt-2 w-full !text-danger"
            onClick={async () => {
              if (await commit(deleteClosure(data, view.initial.id!), '행사를 지웠어요')) back();
            }}
          >
            이 행사 지우기
          </Button>
        )}
      </BottomSheet>
    );
  }

  // ---- 진도 직접 정하기 ----
  if (view.kind === 'pin' && cell.session) {
    return (
      <BottomSheet title={<><BackButton onClick={back} />진도 직접 정하기</>} onClose={onClose}>
        <PinPicker
          calendarMonth={ym}
          initial={cell.session}
          onPreview={(label) => toImpact(`${formatLabel(label)}로 정하기`, setPin(data, date, label), '정하기', '진도를 정했어요')}
        />
      </BottomSheet>
    );
  }

  const week = weekChip ? WEEK_COLORS[weekChip.weekNo] : null;
  return (
    <BottomSheet
      title={
        <>
          {title}
          {weekChip && (
            <span className="inline-flex h-6 items-center rounded-[7px] px-2 text-[12px] font-extrabold text-[#1E2A1F]" style={{ background: week! }}>
              {formatLabel(weekChip)}
            </span>
          )}
        </>
      }
      onClose={onClose}
    >
      {/* 공휴일: 맨 위 스위치 */}
      {holiday && (
        <div className="mb-1 flex items-center gap-2 rounded-box border border-line px-3.5">
          <div className="min-w-0 flex-1 py-2">
            <p className="text-[15px] font-extrabold text-danger">{holiday.name}</p>
            <p className="text-[13px] text-ink2">{locked ? '확정 풀면 바꿀 수 있어요' : holiday.teaches ? '이 날 정규수업을 해요' : '쉬는 날이에요'}</p>
          </div>
          <span className="text-[14px] font-bold">이 날 정규수업 하기</span>
          <Toggle
            on={holiday.teaches}
            label="이 날 정규수업 하기"
            disabled={locked}
            onChange={(on) => toImpact(on ? '정규수업 하기' : '쉬는 날로', setHolidayIgnored(data, date, holiday.name, on), on ? '수업하기' : '쉬는 날로', on ? '이 날 수업해요' : '이 날은 쉬어요')}
          />
        </div>
      )}

      {/* 정규수업 */}
      {day.classes.length > 0 ? (
        <>
          <SectionLabel>정규수업</SectionLabel>
          <ClassRow date={date} classes={day.classes} />
        </>
      ) : (
        <p className="mt-3 text-[15px] text-ink2">{day.noClassReason && day.noClassReason !== '주말' ? `정규수업이 없어요 · ${day.noClassReason}` : '정규수업이 없어요'}</p>
      )}

      {/* 체험수업 */}
      <SectionLabel>체험수업</SectionLabel>
      <TrialCards date={date} classId={null} />

      {/* 토요 보강 */}
      {makeupDay && (
        <>
          <SectionLabel right={<span className="text-[13px] font-bold text-mk-ink">{makeupLine(bookings) ?? '보강데이'}</span>}>토요 보강</SectionLabel>
          <SaturdayMakeup date={date} />
        </>
      )}

      {/* 휴원 */}
      {closure && (
        <>
          <SectionLabel>휴원</SectionLabel>
          <div className="flex items-center gap-2 border-y border-line2 py-1">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-extrabold">{closure.label}</p>
              <p className="text-[13px] text-ink2">
                {md(closure.startDate)}
                {closure.endDate !== closure.startDate && `~${md(closure.endDate)}`}
                {closure.weekdays && closure.weekdays.length > 0 && ` · ${closure.weekdays.map((w) => WEEKDAY_NAMES[w]).join('·')}만`}
              </p>
            </div>
            <Button variant="ghost" onClick={() => setView({ kind: 'closure', initial: closure })}>
              고치기
            </Button>
          </div>
        </>
      )}

      {/* 행사 메모 */}
      {events.length > 0 && (
        <>
          <SectionLabel>행사 메모</SectionLabel>
          <ul className="divide-y divide-line2 border-y border-line2">
            {events.map((e) => (
              <li key={e.id} className="flex items-center gap-2 py-1">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold">{e.label}</p>
                  <p className="text-[13px] text-ink2">
                    {md(e.startDate)}
                    {e.endDate !== e.startDate && `~${md(e.endDate)}`}
                    {!e.showOnCalendar && ' · 안내 달력에 안 나와요'}
                  </p>
                </div>
                <Button variant="ghost" onClick={() => setView({ kind: 'event', initial: e })}>
                  고치기
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* 이 날에 대해 */}
      <button type="button" onClick={() => setFoldOpen((v) => !v)} aria-expanded={foldOpen} className="mt-3 flex h-[50px] w-full items-center justify-between border-t border-line2 text-[15px] font-bold text-ink2">
        <span>이 날에 대해</span>
        <ChevronRight className={`h-[18px] w-[18px] transition-transform ${foldOpen ? 'rotate-90' : ''}`} />
      </button>
      {foldOpen && (
        <div className="divide-y divide-line2 border-t border-line2">
          {locked && isWeekday && trackActive && <p className="py-3 text-[15px] text-ink2">확정 풀면 바꿀 수 있어요.</p>}
          {canChange && cell.status === 'session' && (
            <>
              <Row onClick={() => toImpact('휴강', setSkip(data, date, true), '휴강하기', '휴강으로 바꿨어요')}>이 날 휴강</Row>
              <Row onClick={() => setView({ kind: 'pin' })}>진도 직접 정하기</Row>
              {override?.type === 'pin' && <Row onClick={() => toImpact('정하기 풀기', setPin(data, date, null), '풀기', '진도 정하기를 풀었어요')}>정한 진도 풀기</Row>}
            </>
          )}
          {canChange && cell.status === 'skipped' && <Row onClick={() => toImpact('휴강 취소', setSkip(data, date, false), '휴강 취소', '휴강을 취소했어요')}>휴강 취소</Row>}
          <Row onClick={() => setView({ kind: 'closure', initial: { startDate: date, endDate: date } })}>여기서부터 휴원 추가</Row>
          {cell.weekday === 6 && <MakeupToggle date={date} isMakeup={makeupDay} onPreview={(next, on) => commitNow(next, on)} />}
          <Row onClick={() => setView({ kind: 'event', initial: { startDate: date, endDate: date } })} icon={<PlusIcon className="h-[18px] w-[18px]" />}>
            행사 메모
          </Row>
        </div>
      )}
    </BottomSheet>
  );

  function commitNow(next: AppData, on: boolean) {
    void commit(next, on ? '보강데이로 지정했어요' : '보강데이를 해제했어요').then((ok) => ok && onClose());
  }
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="뒤로" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
      <ChevronLeft className="h-5 w-5" />
    </button>
  );
}

function Row({ children, onClick, icon }: { children: ReactNode; onClick: () => void; icon?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-[50px] w-full items-center justify-between text-left text-[15px] font-bold text-ink2 hover:bg-hover">
      <span>{children}</span>
      {icon ?? <ChevronRight className="h-[18px] w-[18px]" />}
    </button>
  );
}

function MakeupToggle({ date, isMakeup, onPreview }: { date: string; isMakeup: boolean; onPreview: (next: AppData, on: boolean) => void }) {
  const { data } = useAppData();
  const ym = monthOf(date);
  const current = makeupDaysOf(data, ym);
  return (
    <div>
      <Row onClick={() => onPreview(setMakeup(data, date, !isMakeup), !isMakeup)}>{isMakeup ? '보강데이 해제' : '이 날을 보강데이로 지정'}</Row>
      <p className="-mt-1 pb-2 text-[13px] text-ink2">
        {monthName(ym)} 보강데이: {current.length ? current.map(md).join(', ') : '없음'}
      </p>
    </div>
  );
}

/** 그날 정규수업 반 카드 한 줄. 반을 누르면 명단이 펼쳐지고 [＋ 이 반에 체험 넣기] */
function ClassRow({ date, classes }: { date: string; classes: ReturnType<typeof classesOnDate>['classes'] }) {
  const { roster } = useRoster();
  const [open, setOpen] = useState<string | null>(null);
  const cur = classes.find((c) => c.id === open);
  const members = cur ? classMembersOn(roster, cur.id, date) : [];
  return (
    <div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(classes.length, 4)}, minmax(0, 1fr))` }}>
        {classes.map((c) => {
          const n = classMembersOn(roster, c.id, date).length;
          return (
            <ClassChip
              key={c.id}
              tone={gradeTone(classGradeCodeOn(c, date))}
              selected={open === c.id}
              onClick={() => setOpen(open === c.id ? null : c.id)}
              title={shortTime(c.startTime)}
              sub={`${classGradeLabel(c, date)} · ${n}명`}
              ariaLabel={`${shortTime(c.startTime)} ${classGradeLabel(c, date)} ${n}명`}
            />
          );
        })}
      </div>
      {cur && (
        <div className="mt-2 border-t border-line2 pt-2">
          <p className="mb-2 text-[15px] font-bold">
            {members.length > 0 ? members.map((m) => m.name).join(' · ') : <span className="font-normal text-ink2">명단이 비어 있어요</span>}
          </p>
          <TrialCards date={date} classId={cur.id} addLabel="이 반에 체험 넣기" />
        </div>
      )}
    </div>
  );
}

function PinPicker({ calendarMonth, initial, onPreview }: { calendarMonth: string; initial: { courseMonth: string; weekNo: WeekNo }; onPreview: (label: { courseMonth: string; weekNo: WeekNo }) => void }) {
  const [courseMonth, setCourseMonth] = useState(initial.courseMonth);
  const [weekNo, setWeekNo] = useState<WeekNo>(initial.weekNo);
  const months = monthsBetween(addMonthsYm(calendarMonth, -3), addMonthsYm(calendarMonth, 3));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="진도 월">
          <select className={inputClass} value={courseMonth} onChange={(e) => setCourseMonth(e.target.value)}>
            {months.map((m) => (
              <option key={m} value={m}>
                {m.slice(0, 4)}년 {monthName(m)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="주">
          <select className={inputClass} value={weekNo} onChange={(e) => setWeekNo(Number(e.target.value) as WeekNo)}>
            {[1, 2, 3, 4].map((w) => (
              <option key={w} value={w}>
                {w}주
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Button variant="primary" className="w-full" onClick={() => onPreview({ courseMonth, weekNo })}>
        그림으로 보기
      </Button>
    </div>
  );
}
