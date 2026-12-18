// 토요 보강: 10:00~ 30분 타임마다 이름 칩 + ＋. 한 아이는 같은 날 여러 타임 가능(칩에 1/N … N/N).
import { useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { useRoster } from '../../app/RosterContext.tsx';
import { PlusIcon } from '../../components/icons.tsx';
import { BottomSheet, Button, inputClass } from '../../components/ui.tsx';
import { shortTime } from '../../engine/classTime.ts';
import type { MakeupBookingRow } from '../../storage/rosterTypes.ts';
import { updateSettings } from '../../app/mutations.ts';
import { MakeupHoursEditor } from '../makeup/MakeupHoursEditor.tsx';
import { hhmm12 } from '../../engine/timeFmt.ts';
import { MAKEUP_MINUTES, bookingsOutside, daySlots, defaultMakeupHours, makeupHoursFor, withDayHours, makeupSummary, planAddBooking, planCancelBooking, planMoveBooking, slotCrowded } from '../makeup/makeupModel.ts';
import { studentGradeLabel } from '../roster/rosterModel.ts';
import { matchesName } from '../roster/students/studentModel.ts';
import { fromMinutes, toMinutes } from '../../engine/classTime.ts';

const endOf = (t: string) => fromMinutes(toMinutes(t) + MAKEUP_MINUTES);

/** "보강 10:30~12:30 · 5명" (예약이 없으면 null) */
export function makeupLine(bookings: Pick<MakeupBookingRow, 'startTime' | 'studentId'>[]): string | null {
  const s = makeupSummary(bookings);
  return s.range ? `보강 ${shortTime(s.range[0])}~${shortTime(s.range[1])} · ${s.people}명` : null;
}

export function SaturdayMakeup({ date }: { date: string }) {
  const { roster } = useRoster();
  const [pick, setPick] = useState<{ kind: 'add'; time: string } | { kind: 'booked'; booking: MakeupBookingRow } | null>(null);
  const { data, commit } = useAppData();
  const [editing, setEditing] = useState(false);
  const hours = makeupHoursFor(data.settings, date);
  const def = defaultMakeupHours(data.settings);
  const changed = hours.start !== def.start || hours.end !== def.end;
  const slots = daySlots(roster, date, hours);
  const outside = bookingsOutside(roster.makeupBookings.filter((b) => b.date === date), hours);
  const setHours = (h: typeof hours | null) => commit(updateSettings(data, { makeup: withDayHours(data.settings, date, h) }));
  return (
    <div>
      <div className="border-b border-line2 pb-2">
        <button type="button" aria-expanded={editing} onClick={() => setEditing((v) => !v)} className="flex min-h-11 w-full items-center justify-between text-left text-[14px] font-bold text-ink2">
          <span>
            {hhmm12(hours.start)} ~ {hhmm12(hours.end)}
            {changed ? ' · 이 날만' : ''}
          </span>
          <span className="text-pri">{editing ? '닫기' : '시간 바꾸기'}</span>
        </button>
        {editing && (
          <div className="space-y-2">
            <MakeupHoursEditor value={hours} onChange={setHours} />
            {changed && (
              <Button className="w-full" onClick={() => setHours(null)}>
                기본으로
              </Button>
            )}
          </div>
        )}
        {outside.count > 0 && (
          <p className="mt-1 text-[13px] font-bold text-danger">
            {outside.times.map(hhmm12).join('·')} 예약 {outside.count}명이 시간 밖에 있어요
          </p>
        )}
      </div>
      <ul className="divide-y divide-line2">
        {slots.map((s) => (
          <li key={s.time} className="flex items-start gap-2 py-1">
            <span className="w-[6.4rem] shrink-0 whitespace-nowrap pt-3 text-[14px] font-bold text-ink2">
              {shortTime(s.time)}~{shortTime(endOf(s.time))}
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 py-0.5">
              {s.entries.map(({ booking, student, ordinal }) => (
                <button
                  key={booking.id}
                  type="button"
                  onClick={() => setPick({ kind: 'booked', booking })}
                  className="min-h-11 rounded-ctl border border-mk-edge bg-mk px-3 text-[15px] font-extrabold text-mk-ink"
                >
                  {student?.name ?? '(삭제된 학생)'}
                  {ordinal && <span className="ml-1 text-[12px] font-bold">{ordinal.n}/{ordinal.of}</span>}
                </button>
              ))}
              {slotCrowded(s.entries.length) && <span className="text-[13px] font-bold text-danger">{s.entries.length}명 · 많아요</span>}
            </div>
            <button
              type="button"
              aria-label={`${shortTime(s.time)} 학생 추가`}
              onClick={() => setPick({ kind: 'add', time: s.time })}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl border border-line text-ink2 hover:bg-hover"
            >
              <PlusIcon className="h-5 w-5" />
            </button>
          </li>
        ))}
      </ul>
      {pick?.kind === 'add' && <AddSheet date={date} time={pick.time} onClose={() => setPick(null)} />}
      {pick?.kind === 'booked' && <BookedSheet booking={pick.booking} onClose={() => setPick(null)} />}
    </div>
  );
}

const when = (date: string, time: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))} ${shortTime(time)}`;

function AddSheet({ date, time, onClose }: { date: string; time: string; onClose: () => void }) {
  const { roster, mutate } = useRoster();
  const { showToast } = useAppData();
  const [q, setQ] = useState('');
  const todayCount = (id: string) => roster.makeupBookings.filter((b) => b.date === date && b.studentId === id).length;
  // 이 타임에 이미 들어 있는 아이만 뺀다(같은 타임 두 번만 막음)
  const hasSlot = (id: string) => roster.makeupBookings.some((b) => b.date === date && b.startTime === time && b.studentId === id);
  const list = q.trim()
    ? roster.students.filter((s) => s.status !== 'left' && matchesName(s.name, q) && !hasSlot(s.id)).slice(0, 10)
    : [];
  const add = async (id: string) => {
    const plan = planAddBooking(roster, id, date, time);
    if (!plan.ok) return showToast(plan.reason);
    if (await mutate(plan.change, '보강을 잡았어요')) onClose();
  };
  return (
    <BottomSheet title={`보강 ${when(date, time)}`} onClose={onClose}>
      <input className={inputClass} placeholder="이름 찾기" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <ul className="mt-2 divide-y divide-line2">
        {list.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => void add(s.id)} className="flex min-h-12 w-full items-center gap-2 text-left hover:bg-hover">
              <span className="text-[16px] font-bold">{s.name}</span>
              <span className="text-[13px] text-ink2">{studentGradeLabel(s, date)}</span>
              {todayCount(s.id) >= 1 && <span className="ml-auto text-[13px] font-bold text-mk-ink">이 날 한 번 더</span>}
            </button>
          </li>
        ))}
        {q.trim() && list.length === 0 && <li className="py-3 text-[15px] text-ink2">찾는 학생이 없어요.</li>}
      </ul>
    </BottomSheet>
  );
}

function BookedSheet({ booking, onClose }: { booking: MakeupBookingRow; onClose: () => void }) {
  const { roster, mutate } = useRoster();
  const { showToast } = useAppData();
  const [moving, setMoving] = useState(false);
  const student = roster.students.find((s) => s.id === booking.studentId);
  const { data } = useAppData();
  const slots = daySlots(roster, booking.date, makeupHoursFor(data.settings, booking.date));
  const move = async (time: string) => {
    const plan = planMoveBooking(roster, booking, booking.date, time);
    if (!plan.ok) return showToast(plan.reason);
    if (await mutate(plan.change, '보강 시간을 옮겼어요')) onClose();
  };
  return (
    <BottomSheet title={`${student?.name ?? ''} · ${when(booking.date, booking.startTime)}`} onClose={onClose}>
      {moving ? (
        <div className="grid grid-cols-3 gap-2">
          {slots.map((s) => (
            <button
              key={s.time}
              type="button"
              onClick={() => void move(s.time)}
              className={`min-h-11 rounded-ctl border text-[15px] font-bold hover:bg-hover ${s.time === booking.startTime ? 'border-pri bg-pri-soft text-pri' : 'border-line bg-surface'}`}
            >
              {shortTime(s.time)}
              {s.entries.length > 0 && <span className="block text-[11px] font-semibold text-ink2">{s.entries.length}명</span>}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <Button variant="primary" className="w-full" onClick={() => setMoving(true)}>
            다른 시간으로 옮기기
          </Button>
          <Button
            className="w-full"
            onClick={async () => {
              if (await mutate(planCancelBooking(booking), '보강을 취소했어요')) onClose();
            }}
          >
            보강 취소
          </Button>
        </div>
      )}
    </BottomSheet>
  );
}

