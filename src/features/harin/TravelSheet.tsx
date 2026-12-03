// 이동 블록을 눌렀을 때: 이 블록만 이동 시간 바꾸기 / 이번만 이동 없음 / 기본값으로. 설정 화면과 같은 토큰(harinTheme).
import { useState } from 'react';
import { shortTime } from '../../engine/classTime.ts';
import { baseTravel, travelOf, type TravelBlock } from '../../engine/harin/index.ts';
import type { KidActivityRow, KidBlockRow } from '../../storage/rosterTypes.ts';
import { HARIN_COLORS as C } from './harinTheme.ts';
import { Stepper } from './settings/SettingsUI.tsx';

export function TravelSheet({
  travel,
  owner,
  activity,
  onSet,
  onClose,
}: {
  travel: TravelBlock;
  owner: KidBlockRow;
  activity: KidActivityRow | undefined;
  onSet: (minutes: number | null) => void;
  onClose: () => void;
}) {
  const base = baseTravel(activity, travel.side);
  const current = travelOf(owner, activity, travel.side);
  const overridden = (travel.side === 'before' ? owner.travelBeforeOverride : owner.travelAfterOverride) !== null;
  const [minutes, setMinutes] = useState(current);
  const name = activity?.name ?? '학원';
  const sideText = travel.fromId ? '두 학원 사이 이동' : travel.side === 'before' ? `${name} 가는 길` : `${name} 끝나고 오는 길`;
  const btn = 'h-12 w-full rounded-2xl text-[15px] font-bold';
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[rgba(30,25,20,.35)]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={sideText} className="max-h-[80vh] w-full max-w-[480px] overflow-y-auto rounded-t-[22px] bg-white px-4 pt-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] font-sans shadow-[0_-6px_20px_rgba(0,0,0,.12)]" style={{ color: C.ink }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-2.5 h-1 w-10 rounded bg-[#DDD]" />
        <h3 className="mb-1 text-[17px] font-bold">{sideText}</h3>
        <p className="mb-3 text-[13px]" style={{ color: C.ink2 }}>
          {shortTime(travel.startTime)}~{shortTime(travel.endTime)} · {travel.minutes}분{overridden ? ' (이 블록만 바꾼 값)' : ` (학원·장소 기본값 ${base}분)`}
        </p>
        {travel.warnings.length > 0 && (
          <p className="mb-3 rounded-xl px-3 py-2 text-[13px]" style={{ background: '#FFF3D6', color: '#7A5A00' }}>
            {travel.warnings.join(', ')}
          </p>
        )}
        <div className="mb-3 flex justify-center">
          <Stepper label="이동 시간" value={`${minutes}분`} onMinus={() => setMinutes((m) => Math.max(5, m - 5))} onPlus={() => setMinutes((m) => Math.min(120, m + 5))} minusDisabled={minutes <= 5} plusDisabled={minutes >= 120} />
        </div>
        <button type="button" className={`${btn} text-white`} style={{ background: C.accent }} onClick={() => onSet(minutes)}>
          이 블록만 {minutes}분으로
        </button>
        <div className="mt-2 flex gap-2">
          <button type="button" className={`${btn} border`} style={{ borderColor: C.line }} onClick={() => onSet(0)}>
            이번만 이동 없음
          </button>
          <button type="button" className={`${btn} border disabled:opacity-40`} style={{ borderColor: C.line }} disabled={!overridden} onClick={() => onSet(null)}>
            기본값으로
          </button>
        </div>
        <p className="mt-3 text-[12.5px]" style={{ color: C.ink3 }}>
          학원·장소 자체의 이동 시간은 [설정 → 학원·장소]에서 바꿔요. 바꾸면 모든 시간표에 적용돼요.
        </p>
      </div>
    </div>
  );
}
