// 설정 > 공휴일(PROMPTS_25 S2): 남은 공휴일을 펼치고, 지난 공휴일은 한 줄로 접는다. 스위치를 켜면 그날 정규수업을 한다.
import { useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { todayStr } from '../../app/RosterContext.tsx';
import { addCustomHoliday, deleteCustomHoliday, setHolidayIgnored } from '../../app/mutations.ts';
import { DateField } from '../../components/DateField.tsx';
import { ChevronRight } from '../../components/icons.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { BottomSheet, Button, Toggle, inputClass } from '../../components/ui.tsx';
import { builtInHolidays } from '../../data/holidays/index.ts';
import { shortDateDay } from '../../engine/timeFmt.ts';
import { Lead, ListGroup, ScreenHeader, SettingsRow } from './SettingsParts.tsx';
import { defaultHolidayYear, holidaysOfYear, pastHolidaysRange, rowTitle, splitHolidays, type HolidayItem } from './settingsModel.ts';

export function HolidaysPage() {
  const { data, commit } = useAppData();
  const today = todayStr();
  const years = [...new Set(builtInHolidays.map((h) => h.date.slice(0, 4)))];
  const [year, setYear] = useState(() => defaultHolidayYear(years, today));
  const [pastOpen, setPastOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const ignored = new Set(data.customHolidays.filter((h) => h.type === 'ignore').map((h) => h.date));
  const { upcoming, past } = splitHolidays(holidaysOfYear(builtInHolidays, data.customHolidays, year), today);

  const row = (h: HolidayItem) => (
    <div key={h.date} className="flex min-h-14 items-center gap-2.5 px-4 py-2">
      <span className="flex min-w-0 flex-1 items-baseline">
        <span className="mr-2 inline-block min-w-[86px] shrink-0 text-[16px] font-semibold">{shortDateDay(h.date, today)}</span>
        <span className={`truncate text-[16px] font-semibold ${ignored.has(h.date) ? 'text-ink3 line-through' : 'text-danger'}`}>{h.name}</span>
      </span>
      {h.added ? (
        <Button variant="ghost" className="text-danger" onClick={() => commit(deleteCustomHoliday(data, h.date), '지웠어요')}>
          삭제
        </Button>
      ) : (
        <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-ink2">
          수업함
          <Toggle on={ignored.has(h.date)} label={`${h.name} 수업함`} onChange={(v) => commit(setHolidayIgnored(data, h.date, h.name, v))} />
        </span>
      )}
    </div>
  );

  return (
    <div>
      <ScreenHeader title={rowTitle('holidays')} />
      <Segmented options={years.map((y) => ({ id: y, label: `${y}년` }))} value={year} onChange={(y) => { setYear(y); setPastOpen(false); }} />
      <Lead>켜면 그날 정규수업을 해요.</Lead>
      <div className="space-y-3">
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-extrabold text-ink2">남은 공휴일</h2>
          {upcoming.length > 0 ? (
            <ListGroup>{upcoming.map(row)}</ListGroup>
          ) : (
            <p className="rounded-box border border-line bg-surface px-4 py-4 text-[15px] text-ink2">남은 공휴일이 없어요.</p>
          )}
        </section>
        {past.length > 0 && (
          <ListGroup>
            <SettingsRow
              title={`지난 공휴일 ${past.length}일`}
              summary={pastHolidaysRange(past, today)}
              onClick={() => setPastOpen((o) => !o)}
              chevron={false}
              right={<ChevronRight className={`h-[18px] w-[18px] shrink-0 text-ink3 transition-transform ${pastOpen ? 'rotate-90' : ''}`} />}
            />
            {pastOpen && past.map(row)}
          </ListGroup>
        )}
        <Button className="w-full !min-h-12 text-[16px] font-extrabold" onClick={() => setAdding(true)}>
          + 임시공휴일 추가
        </Button>
      </div>
      {adding && (
        <AddSheet
          onClose={() => setAdding(false)}
          onAdd={async (date, name) => {
            if (await commit(addCustomHoliday(data, date, name), '공휴일을 추가했어요')) {
              setAdding(false);
              if (years.includes(date.slice(0, 4))) setYear(date.slice(0, 4));
            }
          }}
        />
      )}
    </div>
  );
}

function AddSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (date: string, name: string) => void }) {
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  return (
    <BottomSheet title="임시공휴일 추가" onClose={onClose}>
      <div className="space-y-2">
        <DateField label="임시공휴일 날짜" value={date} onChange={setDate} />
        <input className={inputClass} placeholder="이름" aria-label="임시공휴일 이름" value={name} onChange={(e) => setName(e.target.value)} />
        <Button variant="primary" className="w-full" disabled={!date || !name.trim()} onClick={() => onAdd(date, name.trim())}>
          추가
        </Button>
      </div>
    </BottomSheet>
  );
}
