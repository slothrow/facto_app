// 설정 → 종류 목록 / 종류 고치기. 색은 학원과 같은 이름 붙은 색 버튼.
import { useState } from 'react';
import { useRoster } from '../../../app/RosterContext.tsx';
import { ConfirmDialog } from '../../../components/ui.tsx';
import { newId, type KidCategoryRow } from '../../../storage/rosterTypes.ts';
import { ACADEMY_PALETTE, KIND_PALETTE, paletteOf, type Palette } from '../harinTheme.ts';
import { categoryUseCount } from '../harinModel.ts';
import { BlockPreview } from './BlockPreview.tsx';
import { IconSheet } from './IconSheet.tsx';
import { AddButton, Card, ColorButtons, DangerZone, Field, Group, NavBar, Row, Stepper, TextInput, Tile } from './SettingsUI.tsx';
import type { Nav } from './types.ts';

/** 종류용 색: 시안의 종류 색 + 학원 6색(같은 바탕은 한 번만) */
const KIND_NAMES: [keyof typeof KIND_PALETTE, string][] = [['school', '학교'], ['study', '숙제'], ['meal', '식사'], ['rest', '휴식'], ['home', '자체'], ['sleep', '기타']];
export const CATEGORY_COLORS: (Palette & { name: string })[] = [
  ...KIND_NAMES.map(([k, name]) => ({ ...KIND_PALETTE[k], name })),
  ...ACADEMY_PALETTE.filter((a) => !KIND_NAMES.some(([k]) => KIND_PALETTE[k].bg === a.bg)),
];

export function CategoryList({ nav }: { nav: Nav }) {
  const { roster } = useRoster();
  const cats = [...roster.kidCategories].sort((a, b) => a.sort - b.sort);
  return (
    <>
      <NavBar title="종류" onBack={nav.back} />
      <Card>
        {cats.map((c) => (
          <Row key={c.id} lead={<Tile bg={paletteOf(c).bg} hatch={c.isTravel}>{c.emoji}</Tile>} title={c.name} sub={c.isTravel ? '자동 계산' : c.isActivity ? '학원 목록에서 고름' : `기본 ${c.defaultMinutes}분`} onClick={() => nav.go({ k: 'cat', id: c.id })} />
        ))}
      </Card>
      <AddButton onClick={() => nav.go({ k: 'cat', id: 'new' })}>＋ 종류 추가</AddButton>
    </>
  );
}

export function CategoryEdit({ id, nav }: { id: string; nav: Nav }) {
  const { roster, mutate } = useRoster();
  const cats = [...roster.kidCategories].sort((a, b) => a.sort - b.sort);
  const isNew = id === 'new';
  const found = cats.find((c) => c.id === id);
  const [d, setD] = useState<KidCategoryRow>(() => found ?? { id: newId(), name: '', color: CATEGORY_COLORS[(cats.length * 5) % CATEGORY_COLORS.length].bg, emoji: '⭐', isTravel: false, isActivity: false, defaultMinutes: 50, sort: cats.reduce((m, c) => Math.max(m, c.sort), 0) + 1 });
  const [iconOpen, setIconOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const pal = paletteOf(d);
  const used = isNew ? 0 : categoryUseCount(roster, id);
  const locked = d.isTravel || d.isActivity;

  return (
    <>
      <NavBar
        title={isNew ? '새 종류' : d.name || '종류'}
        onBack={nav.back}
        saveDisabled={!d.name.trim()}
        onSave={() => {
          void mutate({ upsert: { kidCategories: [{ ...d, name: d.name.trim() }] } }, isNew ? '종류를 넣었어요' : '저장했어요');
          nav.back();
        }}
      />
      <BlockPreview name={d.name} icon={d.emoji} palette={pal} hatch={d.isTravel} />
      <Group>이름</Group>
      <Card>
        <Field label="종류 이름">
          <TextInput label="종류 이름" value={d.name} onChange={(name) => setD({ ...d, name })} maxLength={20} placeholder="예: 씻기" autoFocus={isNew} />
        </Field>
      </Card>
      <Group>모양</Group>
      <Card>
        <Row lead={<Tile bg={pal.bg} hatch={d.isTravel}>{d.emoji}</Tile>} title="아이콘" sub="시간표 칸과 이미지에 보여요" value="바꾸기" onClick={() => setIconOpen(true)} />
        {!d.isTravel && (
          <div>
            <Field label="색">{null}</Field>
            <ColorButtons options={CATEGORY_COLORS} value={pal.bg} onChange={(color) => setD({ ...d, color })} />
          </div>
        )}
      </Card>
      {!d.isTravel && (
        <>
          <Group>새 일정 기본 길이</Group>
          <Card>
            <Row title="기본 길이" sub={d.isActivity ? '학원 블록은 학원마다 정한 색을 써요' : undefined} chevron={false}>
              <Stepper label="기본 길이" value={`${d.defaultMinutes}분`} onMinus={() => setD({ ...d, defaultMinutes: Math.max(10, d.defaultMinutes - 10) })} onPlus={() => setD({ ...d, defaultMinutes: Math.min(120, d.defaultMinutes + 10) })} minusDisabled={d.defaultMinutes <= 10} plusDisabled={d.defaultMinutes >= 120} />
            </Row>
          </Card>
        </>
      )}
      {!isNew && !locked && <DangerZone label="이 종류 지우기" reason={used > 0 ? `시간표에서 쓰는 중이라 지울 수 없어요 (일정 ${used}개)` : null} onClick={() => setConfirmDel(true)} />}
      {iconOpen && <IconSheet value={d.emoji} firstGroup="life" onPick={(emoji) => { setD({ ...d, emoji }); setIconOpen(false); }} onClose={() => setIconOpen(false)} />}
      {confirmDel && (
        <ConfirmDialog
          title={`"${d.name}" 종류를 지울까요?`}
          body="종류 목록에서 지워요."
          confirmLabel="지우기"
          danger
          onConfirm={() => {
            if (found) void mutate({ remove: { kidCategories: [found] } }, '지웠어요');
            setConfirmDel(false);
            nav.back();
          }}
          onCancel={() => setConfirmDel(false)}
        />
      )}
    </>
  );
}
