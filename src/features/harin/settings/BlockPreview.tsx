// 고치기 화면 맨 위 "칸 미리보기": 실제 BlockBox로 그 학원·종류·숙제 블록을 그린다(가짜 시간 2:10~3:00).
import { blockShort, homeworkShort, type BlockLook } from '../../../engine/harin/index.ts';
import { BlockBox, blockSurface, type GridItem } from '../BlockBox.tsx';
import { HARIN_COLORS as C, scaleFor, type Palette } from '../harinTheme.ts';

export function BlockPreview({ name, shortName, icon, palette, items = [], hatch }: { name: string; shortName?: string | null; icon: string; palette: Palette; items?: { name: string; shortName?: string | null; minutes: number | null }[]; hatch?: boolean }) {
  const f = scaleFor(390).font;
  const look: BlockLook = { emoji: icon, name: name || '이름', color: palette.bg, place: null, shortName: blockShort(name || '이름', shortName) };
  const gi: GridItem[] = items.map((i, k) => ({ id: String(k), name: homeworkShort({ name: i.name || '숙제', shortName: i.shortName }), minutes: i.minutes }));
  return (
    <div className="mb-1 flex items-center gap-3.5 rounded-2xl border bg-white px-3.5 py-3" style={{ borderColor: C.line }}>
      <div aria-label="칸 미리보기" style={{ width: 70, height: 64, flexShrink: 0, ...blockSurface(palette, 8, 3), overflow: 'hidden', ...(hatch ? { opacity: 0.9 } : {}) }}>
        <BlockBox g={{ id: 'preview', startTime: '14:10', endTime: '15:00', look, palette, icon, items: gi }} height={62} font={{ name: f.name, time: f.time, item: f.item, min: f.min }} iconPx={22} narrow />
      </div>
      <p className="text-[12.5px] leading-normal" style={{ color: C.ink2 }}>
        시간표 칸에는 이렇게 보여요.
        <br />
        이름·아이콘·색을 바꾸면 바로 바뀝니다.
      </p>
    </div>
  );
}
