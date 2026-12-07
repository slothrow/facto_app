// 설정 > 진도 시작점(PROMPTS_25 S5): 요일 5줄. 줄을 누르면 시트에서 시작 날짜 · 그날 진도 월 · 주차를 고치고 저장한다.
import { useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { todayStr } from '../../app/RosterContext.tsx';
import { setTrackAnchor } from '../../app/mutations.ts';
import { DateField } from '../../components/DateField.tsx';
import { MonthStepper } from '../../components/MonthStepper.tsx';
import { BottomSheet, Button } from '../../components/ui.tsx';
import { weekdayOf } from '../../engine/dates.ts';
import { WEEKDAY_NAMES } from '../../engine/label.ts';
import type { WeekNo } from '../../engine/types.ts';
import type { TrackAnchorRow } from '../../storage/types.ts';
import { Lead, ListGroup, ScreenHeader, SettingsRow } from './SettingsParts.tsx';
import { anchorRowText, rowTitle } from './settingsModel.ts';

const WEEK_BG: Record<WeekNo, string> = { 1: 'bg-wk1', 2: 'bg-wk2', 3: 'bg-wk3', 4: 'bg-wk4' };

export function AnchorsPage() {
  const { data } = useAppData();
  const today = todayStr();
  const [editing, setEditing] = useState<TrackAnchorRow | null>(null);
  const rows = [...data.trackAnchors].sort((a, b) => a.weekday - b.weekday);
  return (
    <div>
      <ScreenHeader title={rowTitle('anchors')} />
      <Lead>요일마다 진도를 어디서부터 셀지 정해요. 처음 한 번만 맞추면 돼요.</Lead>
      <ListGroup>
        {rows.map((a) => (
          <SettingsRow key={a.weekday} title={anchorRowText(a, today)} onClick={() => setEditing(a)} />
        ))}
      </ListGroup>
      {editing && <AnchorSheet anchor={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function AnchorSheet({ anchor, onClose }: { anchor: TrackAnchorRow; onClose: () => void }) {
  const { data, commit } = useAppData();
  const name = WEEKDAY_NAMES[anchor.weekday];
  const [date, setDate] = useState(anchor.startDate);
  const [courseMonth, setCourseMonth] = useState(anchor.courseMonth);
  const [weekNo, setWeekNo] = useState<WeekNo>(anchor.weekNo);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!date || !courseMonth) return setError('날짜와 진도 월을 골라 주세요.');
    if (weekdayOf(date) !== anchor.weekday) return setError(`${name}요일 날짜를 골라 주세요.`);
    setError(null);
    if (await commit(setTrackAnchor(data, { weekday: anchor.weekday, startDate: date, courseMonth, weekNo }), '진도 시작점을 저장했어요')) onClose();
  };

  return (
    <BottomSheet title={`${name}요일 진도 시작점`} onClose={onClose}>
      <div className="space-y-3">
        <div>
          <span className="mb-1 block text-[13px] font-bold text-ink2">시작 날짜</span>
          <DateField label={`${name}요일 시작 날짜`} value={date} onChange={setDate} />
        </div>
        <div>
          <span className="mb-1 block text-[13px] font-bold text-ink2">그날 진도 월</span>
          <MonthStepper label={`${name}요일 진도 월`} value={courseMonth} onChange={setCourseMonth} />
        </div>
        <div>
          <span className="mb-1 block text-[13px] font-bold text-ink2">그날 몇 주</span>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={`${name}요일 주`}>
            {([1, 2, 3, 4] as WeekNo[]).map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={weekNo === w}
                onClick={() => setWeekNo(w)}
                className={`min-h-11 rounded-ctl border border-line text-[15px] font-bold text-ink ${WEEK_BG[w]} ${weekNo === w ? 'shadow-[0_0_0_2px_rgba(31,58,138,.28)]' : ''}`}
              >
                {w}주
              </button>
            ))}
          </div>
        </div>
        {error && <p className="text-[14px] text-danger">{error}</p>}
        <Button variant="primary" className="w-full !min-h-12 text-[16px] font-extrabold" onClick={save}>
          저장
        </Button>
      </div>
    </BottomSheet>
  );
}
