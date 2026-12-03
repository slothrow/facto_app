// 이동 블록을 눌렀을 때: 이 블록만 이동 시간 바꾸기 / 이번만 이동 없음 / 기본값으로
import { useState } from 'react';
import { BottomSheet, Button } from '../../components/ui.tsx';
import { shortTime } from '../../engine/classTime.ts';
import { travelOf, type TravelBlock } from '../../engine/harin/index.ts';
import type { KidActivityRow, KidBlockRow } from '../../storage/rosterTypes.ts';

/** 이동 블록 탭: 이 블록만 이동 시간 바꾸기 / 이번만 이동 없음 / 기본값으로 */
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
  const base = activity && !activity.isHome ? activity.travelMinutes : 0;
  const current = travelOf(owner, activity, travel.side);
  const overridden = (travel.side === 'before' ? owner.travelBeforeOverride : owner.travelAfterOverride) !== null;
  const [minutes, setMinutes] = useState(current);
  const sideText = travel.fromId ? '두 학원 사이 이동' : travel.side === 'before' ? `${activity?.name ?? '학원'} 가는 길` : `${activity?.name ?? '학원'} 끝나고 오는 길`;
  return (
    <BottomSheet title={`🚶 ${sideText}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-base text-stone-600">
          {shortTime(travel.startTime)}~{shortTime(travel.endTime)} · {travel.minutes}분
          {overridden ? ' (이 블록만 바꾼 값)' : ` (학원 기본값 ${base}분)`}
        </p>
        {travel.warnings.length > 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-base text-amber-800">⚠️ {travel.warnings.join(', ')}</p>}
        <div className="flex items-center justify-center gap-3">
          <Button className="w-14 text-2xl" onClick={() => setMinutes((m) => Math.max(5, m - 5))} aria-label="5분 줄이기">
            −
          </Button>
          <span className="w-24 text-center text-3xl font-bold">{minutes}분</span>
          <Button className="w-14 text-2xl" onClick={() => setMinutes((m) => Math.min(120, m + 5))} aria-label="5분 늘리기">
            +
          </Button>
        </div>
        <Button variant="primary" className="w-full !bg-[#E0607E]" onClick={() => onSet(minutes)}>
          이 블록만 {minutes}분으로
        </Button>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => onSet(0)}>
            이번만 이동 없음
          </Button>
          <Button className="flex-1" disabled={!overridden} onClick={() => onSet(null)}>
            기본값으로
          </Button>
        </div>
        <p className="text-sm text-stone-500">학원 자체의 이동 시간은 [관리 → 학원]에서 바꿔요. 바꾸면 모든 시간표에 적용돼요.</p>
      </div>
    </BottomSheet>
  );
}
