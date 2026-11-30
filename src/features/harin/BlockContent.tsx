// 시간표 블록 안 글자(이름·시간·장소·할 일). 폰 주간 화면과 이미지(HarinPoster)가 같은 컴포넌트를 써서 항상 같게 보인다.
// 글자 크기 f(px) 하나만 정하면 나머지는 비율로 정해진다. 말줄임 없이 줄바꿈으로 전부 보여 주고, 모자라는 높이는 늘임표(growLayout)가 채운다.
import type { CSSProperties } from 'react';
import { shortTime } from '../../engine/classTime.ts';
import type { BlockLook } from '../../engine/harin/index.ts';
import type { KidBlockItemRow, KidBlockRow } from '../../storage/rosterTypes.ts';

export interface BlockContentData {
  block: Pick<KidBlockRow, 'startTime' | 'endTime'>;
  look: BlockLook;
  items?: KidBlockItemRow[];
  /** 체크한 할 일 id(취소선) */
  doneItemIds?: Set<string>;
  /** 할 일 id → 그날 숙제 메모(할 일 이름 옆에 작게) */
  itemNotes?: Map<string, string>;
  /** 숙제 화면의 "하는 날"에 따라 이 블록 아래에 자동으로 붙은 숙제 */
  autoHomework?: { id: string; emoji: string; name: string; minutes: number | null; memo: string | null; done: boolean }[];
}

const wrap: CSSProperties = { overflowWrap: 'anywhere', wordBreak: 'keep-all', lineHeight: 1.2 };

/** 블록 바깥 상자의 안쪽 여백·테두리(측정할 때도 같은 값을 써서 높이가 어긋나지 않게 한다) */
export const blockBoxStyle = (color: string, scale = 1): CSSProperties => ({
  backgroundColor: color,
  borderRadius: 18 * scale,
  border: `${Math.max(1, 3 * scale)}px solid #fff`,
  padding: `${4 * scale}px ${8 * scale}px`,
  boxSizing: 'border-box',
  boxShadow: '0 3px 8px rgba(120,80,100,0.18)',
});

export function BlockContent({ g, f }: { g: BlockContentData; f: number }) {
  const { block: b, look } = g;
  const items = g.items ?? [];
  return (
    <div>
      <div style={{ fontSize: f * 1.1, ...wrap }}>
        {look.emoji} {look.name}
      </div>
      <div className="text-stone-600" style={{ fontSize: f * 0.74, lineHeight: 1.2, whiteSpace: 'nowrap' }}>
        {shortTime(b.startTime)}~{shortTime(b.endTime)}
      </div>
      {look.place && (
        <div className="text-stone-500" style={{ fontSize: f * 0.75, ...wrap }}>
          📍{look.place}
        </div>
      )}
      {((g.autoHomework ?? []).length > 0 || items.length > 0) && (
        <ul style={{ margin: '2px 0 0', padding: 0, listStyle: 'none' }}>
          {(g.autoHomework ?? []).map((h) => (
            <li key={`auto-${h.id}`} className={h.done ? 'text-stone-400 line-through' : 'text-sky-900'} style={{ fontSize: f * 0.82, ...wrap }}>
              {h.done ? '✅' : '✏️'} {h.name}
              {h.minutes ? (
                <span style={{ fontSize: Math.max(10, f * 0.75) }} className="ml-1 text-stone-500">
                  {h.minutes}분
                </span>
              ) : null}
              {h.memo ? (
                <span style={{ fontSize: Math.max(10, f * 0.75) }} className="ml-1 text-sky-700">
                  {h.memo}
                </span>
              ) : null}
            </li>
          ))}
          {items.map((i) => {
            const note = g.itemNotes?.get(i.id);
            return (
              <li key={i.id} className={g.doneItemIds?.has(i.id) ? 'text-stone-400 line-through' : 'text-stone-700'} style={{ fontSize: f * 0.82, ...wrap }}>
                · {i.title}
                {i.minutes ? (
                  <span style={{ fontSize: Math.max(10, f * 0.75) }} className="ml-1 text-stone-500">
                    {i.minutes}분
                  </span>
                ) : null}
                {note ? (
                  <span style={{ fontSize: Math.max(10, f * 0.75) }} className="ml-1 text-sky-700">
                    {note}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
