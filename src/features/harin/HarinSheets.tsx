// 하린 화면의 작은 시트들: 주말 숙제 고르기, 시간 안 정한 숙제, 시간표 이름(만들기·고치기).
import { useState } from 'react';
import { BottomSheet, Button } from '../../components/ui.tsx';
import type { KidHomeworkRow } from '../../storage/rosterTypes.ts';
import { WEEKDAY_LABEL } from './harinModel.ts';
import type { WeekendCard } from './weekendModel.ts';

const chip = (on: boolean) =>
  `inline-flex min-h-[38px] items-center gap-1 rounded-full border px-3 text-[14px] font-semibold ${on ? 'border-[#E7C969] bg-[#FFF0C4] text-[#7A5A00]' : 'border-[#EDE7DD] bg-white text-[#6E655D]'}`;

/** 주말 숙제 고르기: 토·일 줄마다 숙제 칩을 눌러 넣고 뺀다 */
export function WeekendSheet({
  cards, homeworks, hiddenCount, onToggle, onNewHomework, onClose,
}: {
  cards: WeekendCard[];
  homeworks: KidHomeworkRow[];
  hiddenCount: number;
  onToggle: (h: KidHomeworkRow, day: 6 | 7) => void;
  onNewHomework: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet title="주말 숙제 고르기" onClose={onClose}>
      <div className="space-y-4 font-sans">
        {cards.map((c) => (
          <div key={c.day}>
            <div className="mb-1.5 flex items-baseline justify-between">
              <b className="text-[16px]">{c.day === 6 ? '토요일' : '일요일'}</b>
              <span className="text-[13px] font-bold text-[#7A5A00]">{c.total > 0 ? `${c.total}분` : ''}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {homeworks.map((h) => {
                const found = c.chips.find((x) => x.homework.id === h.id);
                const auto = Boolean(found && !found.item);
                return (
                  <button key={h.id} type="button" aria-pressed={Boolean(found)} disabled={auto} onClick={() => onToggle(h, c.day)} className={`${chip(Boolean(found))} ${auto ? 'opacity-70' : ''}`}>
                    {h.name}
                    {h.minutes ? <span className="text-[11.5px] font-medium opacity-75">{h.minutes}분</span> : null}
                    {auto ? <span className="text-[11px] font-medium">하는 날</span> : null}
                  </button>
                );
              })}
              <button type="button" onClick={onNewHomework} className={chip(false)}>
                ＋ 새 숙제
              </button>
            </div>
          </div>
        ))}
        {hiddenCount > 0 && <p className="text-[12px] text-[#9A9088]">숙제가 아닌 예전 주말 항목 {hiddenCount}개는 숨겨 두었어요(지우지 않았어요).</p>}
        <Button variant="primary" className="w-full !bg-[#E0607E]" onClick={onClose}>
          확인
        </Button>
      </div>
    </BottomSheet>
  );
}

/** 시간 안 정한 숙제: 눌러서 시간표에 넣기 */
export function UnplacedSheet({ weekday, list, onPick, onClose }: { weekday: number; list: KidHomeworkRow[]; onPick: (h: KidHomeworkRow) => void; onClose: () => void }) {
  return (
    <BottomSheet title={`${WEEKDAY_LABEL[weekday]}요일 · 아직 시간 안 정한 숙제`} onClose={onClose}>
      <div className="font-sans">
        {list.length === 0 ? (
          <p className="text-[15px] text-[#6E655D]">모두 시간표에 들어갔어요 ✓</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {list.map((h) => (
                <button key={h.id} type="button" onClick={() => onPick(h)} className={chip(false)}>
                  {h.name}
                  {h.minutes ? <span className="text-[11.5px] font-medium opacity-75">{h.minutes}분</span> : null}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-[#9A9088]">숙제를 누르면 그날 빈 시간에 넣는 시트가 열려요.</p>
          </>
        )}
      </div>
    </BottomSheet>
  );
}

/** 시간표 이름 입력(새로 만들기 · 이름 고치기) */
export function NameSheet({ title, initial, onSave, onClose }: { title: string; initial: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(initial);
  return (
    <BottomSheet title={title} onClose={onClose}>
      <div className="space-y-3 font-sans">
        <input autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="예: 26.12월 시간표, 4학년 겨울방학 시간표" className="h-12 w-full rounded-xl border border-[#EDE7DD] px-3 text-[16px]" />
        <div className="flex gap-2">
          <Button className="flex-1" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" className="flex-1 !bg-[#E0607E] disabled:!bg-stone-300" disabled={!name.trim()} onClick={() => onSave(name.trim())}>
            저장
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
