// 이름 쓰는 법 안내(PROMPTS_27 B2): "쓰면 → 이렇게 보여요"를 반 칸 모양 그대로 보여 준다.
// 처음 3번 열 때만 펼쳐 두고, 그 뒤엔 "? 쓰는 법" 한 줄로 접는다(열린 횟수는 기기에 기억).
import { NameParts } from '../../components/NameParts.tsx';

export const GUIDE_FIRST_OPENS = 3;
const KEY = 'facto.board.guideOpens';

/** 반편성을 연 횟수를 1 올리고 올린 값을 돌려준다 */
export function bumpGuideOpens(): number {
  try {
    const n = Number(localStorage.getItem(KEY) ?? '0') + 1;
    localStorage.setItem(KEY, String(n));
    return n;
  } catch {
    return 1;
  }
}

const Mini = ({ name }: { name: string }) => (
  <span className="inline-block w-[84px] shrink-0 rounded-md border border-line bg-white px-1 py-px align-top leading-4 tracking-[-0.5px]">
    <NameParts name={name} size={13} subSize={11} />
  </span>
);

export function NameGuide({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  if (!open)
    return (
      <button type="button" onClick={onToggle} className="mt-1 min-h-9 text-[13px] font-bold text-ink2">
        ? 쓰는 법
      </button>
    );
  return (
    <div className="mt-1.5 space-y-1.5 text-[13px] leading-snug text-[#4A505C]">
      <div className="flex items-start gap-2">
        <span className="w-[92px] shrink-0 font-bold">쉼표(,)로 여러 명</span>
        <span className="min-w-0 flex-1">김주호, 이아윤</span>
      </div>
      <div className="flex items-start gap-2">
        <span className="w-[92px] shrink-0 font-bold">띄우고 학년</span>
        <span className="min-w-0 flex-1">이도현 초3</span>
        <span aria-hidden>→</span>
        <Mini name="이도현 초3" />
      </div>
      <div className="flex items-start gap-2">
        <span className="w-[92px] shrink-0 font-bold">띄우고 메모</span>
        <span className="min-w-0 flex-1">안이서 금만 가능</span>
        <span aria-hidden>→</span>
        <Mini name="안이서 금만 가능" />
      </div>
      <p>메모에는 쉼표 대신 · 를 써요 (금·토만 가능)</p>
      <button type="button" onClick={onToggle} className="min-h-9 text-[13px] font-bold text-ink2">
        접기
      </button>
    </div>
  );
}
