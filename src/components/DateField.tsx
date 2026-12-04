// 날짜 입력(브라우저 기본 날짜 칸 대신, PROMPTS_21 E5): 칸에는 "11/2 (월)"로 보이고, 누르면 작은 달력 시트가 열려 날짜를 한 번 누르면 닫힌다.
import { useState } from 'react';
import { addMonthsYm, eachDay, monthEnd, monthStart, weekdayOf } from '../engine/dates.ts';
import { shortDateDay } from '../engine/timeFmt.ts';
import { ChevronLeft, ChevronRight } from './icons.tsx';
import { BottomSheet } from './ui.tsx';

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const HEAD = ['월', '화', '수', '목', '금', '토', '일'];

export function DateField({ value, onChange, label, placeholder = '날짜 고르기' }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const today = todayStr();
  return (
    <>
      <button
        type="button"
        aria-label={label}
        onClick={() => setOpen(true)}
        className={`flex min-h-11 w-full items-center rounded-ctl border border-line bg-surface px-3 text-left text-[15px] ${value ? 'font-bold text-ink' : 'text-ink3'}`}
      >
        {value ? shortDateDay(value, today) : placeholder}
      </button>
      {open && (
        <DatePickSheet
          title={label}
          value={value}
          onPick={(d) => {
            onChange(d);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function DatePickSheet({ title, value, onPick, onClose }: { title: string; value: string; onPick: (date: string) => void; onClose: () => void }) {
  const today = todayStr();
  const [ym, setYm] = useState((value || today).slice(0, 7));
  const days = eachDay(monthStart(ym), monthEnd(ym));
  // 월요일 시작: 1일 앞의 빈 칸 수
  const lead = (weekdayOf(days[0]) + 6) % 7;
  return (
    <BottomSheet title={title} onClose={onClose}>
      <div className="mb-2 flex items-center">
        <button type="button" aria-label="이전 달" onClick={() => setYm(addMonthsYm(ym, -1))} className="flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
          <ChevronLeft className="h-[22px] w-[22px]" />
        </button>
        <b className="min-w-0 flex-1 text-center text-[17px]">
          {ym.slice(0, 4)}년 {Number(ym.slice(5))}월
        </b>
        <button type="button" aria-label="다음 달" onClick={() => setYm(addMonthsYm(ym, 1))} className="flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
          <ChevronRight className="h-[22px] w-[22px]" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[12px] font-bold text-ink3">
        {HEAD.map((h, i) => (
          <span key={h} className={`py-1 ${i === 5 ? 'text-sat' : i === 6 ? 'text-danger' : ''}`}>
            {h}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {days.map((d) => {
          const on = d === value;
          const isToday = d === today;
          const wd = weekdayOf(d);
          return (
            <button
              key={d}
              type="button"
              aria-label={d}
              aria-pressed={on}
              onClick={() => onPick(d)}
              className={`mx-auto my-0.5 flex h-11 w-11 items-center justify-center rounded-ctl text-[15px] font-bold ${
                on ? 'bg-pri text-white' : isToday ? 'border border-pri text-pri' : wd === 6 ? 'text-sat hover:bg-hover' : wd === 0 ? 'text-danger hover:bg-hover' : 'text-ink hover:bg-hover'
              }`}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );
}
