// 아이 줄에 공통으로 쓰는 작은 표시(전체·개인브리핑 공용)
import { format } from 'date-fns';
import { CheckIcon } from '../../components/icons.tsx';
import type { BriefingRow } from '../../storage/rosterTypes.ts';
import type { Recipient } from './briefingModel.ts';

export function Badges({ r }: { r: Recipient }) {
  return (
    <>
      {r.sibling && <span className="ml-1.5 rounded-md bg-dev-soft px-1.5 py-0.5 text-[12px] font-bold text-dev-ink">형제</span>}
      {r.guest && <span className="ml-1.5 rounded-md bg-trial px-1.5 py-0.5 text-[12px] font-bold text-trial-ink">보강</span>}
    </>
  );
}

/** 보냄 표시("✓ 3:52 보냄"). 누르면 보냄 취소 확인 */
export function SentMark({ row, onCancel }: { row: BriefingRow; onCancel: () => void }) {
  return (
    <button type="button" onClick={onCancel} className="flex h-11 shrink-0 items-center gap-1 rounded-ctl px-2 text-[14px] font-extrabold text-ok hover:bg-ok-soft">
      <CheckIcon className="h-4 w-4" /> {format(new Date(row.sharedAt), 'H:mm')} 보냄
    </button>
  );
}
