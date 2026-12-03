// 아이콘 고르기 시트(학원·숙제·종류 공용). 그룹 탭 + 7열 격자. 고르면 바로 반영하고 닫힌다.
import { useState } from 'react';
import { HARIN_COLORS as C } from '../harinTheme.ts';
import { EMOJI_GROUPS } from '../emojiGroups.ts';

export function IconSheet({ value, firstGroup, onPick, onClose }: { value: string; /** 먼저 선택될 그룹(학원=activity, 숙제=과목 그룹) */ firstGroup: string; onPick: (emoji: string) => void; onClose: () => void }) {
  const initial = EMOJI_GROUPS.find((g) => g.id === firstGroup) ?? EMOJI_GROUPS.find((g) => g.emojis.includes(value)) ?? EMOJI_GROUPS[0];
  const [gid, setGid] = useState(initial.id);
  const [direct, setDirect] = useState('');
  const group = EMOJI_GROUPS.find((g) => g.id === gid) ?? EMOJI_GROUPS[0];
  // 보여 주는 순서: 먼저 선택될 그룹이 맨 앞
  const tabs = [initial, ...EMOJI_GROUPS.filter((g) => g.id !== initial.id)];
  const pickDirect = () => {
    const first = Array.from(direct.trim())[0];
    if (first) onPick(first);
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(30,25,20,.35)]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="아이콘 고르기" className="max-h-[80vh] w-full max-w-[480px] overflow-y-auto rounded-t-[22px] bg-white px-4 pt-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,.12)]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-2.5 h-1 w-10 rounded bg-[#DDD]" />
        <h3 className="mb-2.5 text-[17px] font-bold">아이콘 고르기</h3>
        <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1" role="tablist">
          {tabs.map((g) => (
            <button key={g.id} type="button" role="tab" aria-selected={g.id === gid} onClick={() => setGid(g.id)} className="h-8 shrink-0 rounded-full border px-3 text-[13.5px] font-semibold whitespace-nowrap" style={g.id === gid ? { background: C.ink, color: '#fff', borderColor: C.ink } : { borderColor: C.line, color: C.ink2 }}>
              {g.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {group.emojis.map((e) => (
            <button key={e} type="button" aria-label={`${group.label} ${e}`} aria-pressed={e === value} onClick={() => onPick(e)} className="flex h-11 items-center justify-center rounded-xl text-[24px]" style={e === value ? { background: C.accentSoft, outline: `2px solid ${C.accent}` } : { background: '#F7F4EF' }}>
              {e}
            </button>
          ))}
        </div>
        <div className="mt-3 mb-1 text-[12.5px]" style={{ color: C.ink3 }}>
          목록에 없으면 폰 키보드 이모지로 직접 넣기
        </div>
        <div className="flex gap-2">
          <input aria-label="이모지 직접 입력" value={direct} onChange={(e) => setDirect(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && pickDirect()} placeholder="직접 입력" className="h-[42px] min-w-0 flex-1 rounded-xl border px-3 text-[16px]" style={{ borderColor: C.line }} />
          <button type="button" onClick={pickDirect} disabled={!direct.trim()} className="h-[42px] rounded-xl px-4 text-[14px] font-bold text-white disabled:opacity-40" style={{ background: C.ink }}>
            넣기
          </button>
        </div>
      </div>
    </div>
  );
}
