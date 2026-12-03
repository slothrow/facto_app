// 설정 → 학원 목록 / 학원 고치기(시안 v4 ①).
import { useState } from 'react';
import { useRoster } from '../../../app/RosterContext.tsx';
import { ConfirmDialog } from '../../../components/ui.tsx';
import { BLOCK_SHORT_MAX, DEFAULT_TRAVEL, charCount, clipChars } from '../../../engine/harin/index.ts';
import { newId, type KidActivityRow } from '../../../storage/rosterTypes.ts';
import { ACADEMY_PALETTE, HARIN_COLORS as C, academyPalette } from '../harinTheme.ts';
import { WEEKDAY_LABEL, activityUseCount } from '../harinModel.ts';
import { BlockPreview } from './BlockPreview.tsx';
import { IconSheet } from './IconSheet.tsx';
import { AddButton, Card, ColorButtons, DangerZone, Field, Group, NavBar, Row, Stepper, Switch, TextInput, Tile } from './SettingsUI.tsx';
import type { Nav } from './types.ts';

const sortedActs = (acts: KidActivityRow[]) => [...acts].sort((a, b) => a.sort - b.sort);

export function ActivityList({ nav }: { nav: Nav }) {
  const { roster } = useRoster();
  const acts = sortedActs(roster.kidActivities);
  const mainId = nav.timetableId;
  return (
    <>
      <NavBar title="학원·장소" onBack={nav.back} />
      {acts.length > 0 && (
        <Card>
          {acts.map((a, i) => {
            const days = [...new Set(roster.kidBlocks.filter((b) => b.activityId === a.id && b.timetableId === mainId).map((b) => b.weekday))].sort().map((d) => WEEKDAY_LABEL[d]).join('·');
            const hw = roster.kidHomeworks.filter((h) => h.activityId === a.id).length;
            const mode = a.travelMode ?? 'both';
            const sub = [days, a.isHome ? '집 수업' : mode === 'before' ? `가는 길 ${a.travelMinutes}분` : mode === 'after' ? `오는 길 ${a.travelMinutes}분` : `이동 ${a.travelMinutes}분`, hw ? `숙제 ${hw}개` : ''].filter(Boolean).join(' · ');
            return <Row key={a.id} lead={<Tile bg={academyPalette(a.color, i).bg}>{a.emoji}</Tile>} title={a.name} sub={sub} onClick={() => nav.go({ k: 'act', id: a.id })} />;
          })}
        </Card>
      )}
      <AddButton onClick={() => nav.go({ k: 'act', id: 'new' })}>＋ 학원·장소 추가</AddButton>
    </>
  );
}

export function ActivityEdit({ id, nav }: { id: string; nav: Nav }) {
  const { roster, mutate } = useRoster();
  const acts = sortedActs(roster.kidActivities);
  const isNew = id === 'new';
  const found = acts.find((a) => a.id === id);
  const rank = isNew ? acts.length : Math.max(0, acts.findIndex((a) => a.id === id));
  const [d, setD] = useState<KidActivityRow>(() =>
    found
      ? // 장소는 메모에 합쳐서 보여 준다(저장하면 place는 비운다)
        { ...found, color: academyPalette(found.color, rank).bg, memo: [found.place, found.memo].filter(Boolean).join(' · ') || null, place: null }
      : { id: newId(), name: '', emoji: '🎹', color: ACADEMY_PALETTE[acts.length % ACADEMY_PALETTE.length].bg, place: null, memo: null, travelMinutes: DEFAULT_TRAVEL, travelMode: 'both', isHome: false, sort: acts.reduce((m, a) => Math.max(m, a.sort), 0) + 1, shortName: null },
  );
  const [iconOpen, setIconOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const used = isNew ? 0 : activityUseCount(roster, id);
  const hwUsed = isNew ? 0 : roster.kidHomeworks.filter((h) => h.activityId === id).length;
  const pal = academyPalette(d.color, rank);
  const reason = used > 0 || hwUsed > 0 ? `시간표에서 쓰는 중이라 지울 수 없어요 (${[used ? `일정 ${used}개` : '', hwUsed ? `숙제 ${hwUsed}개` : ''].filter(Boolean).join(' · ')})` : null;

  return (
    <>
      <NavBar
        title={isNew ? '새 학원·장소' : d.name || '학원·장소'}
        onBack={nav.back}
        saveDisabled={!d.name.trim()}
        onSave={() => {
          void mutate({ upsert: { kidActivities: [{ ...d, name: d.name.trim(), place: null, memo: d.memo?.trim() || null }] } }, isNew ? '학원을 넣었어요' : '저장했어요');
          nav.back();
        }}
      />
      <BlockPreview name={d.name} shortName={d.shortName} icon={d.emoji} palette={pal} />
      <Group>이름</Group>
      <Card>
        <Field label="이름">
          <TextInput label="이름" value={d.name} onChange={(name) => setD({ ...d, name })} maxLength={30} placeholder="예: 피아노, 도서관" autoFocus={isNew} />
        </Field>
        <Field label="칸에 보일 이름" hint={`${charCount(d.shortName ?? '')}/${BLOCK_SHORT_MAX}자`}>
          <TextInput label="칸에 보일 이름" value={d.shortName ?? ''} onChange={(v) => setD({ ...d, shortName: clipChars(v, BLOCK_SHORT_MAX) || null })} maxLength={BLOCK_SHORT_MAX} placeholder={`비우면 이름 앞 ${BLOCK_SHORT_MAX}자`} />
        </Field>
      </Card>
      <Group>모양</Group>
      <Card>
        <Row lead={<Tile bg={pal.bg}>{d.emoji}</Tile>} title="아이콘" sub="시간표 칸과 이미지에 보여요" value="바꾸기" onClick={() => setIconOpen(true)} />
        <div>
          <Field label="색">{null}</Field>
          <ColorButtons options={ACADEMY_PALETTE} value={pal.bg} onChange={(color) => setD({ ...d, color })} />
        </div>
      </Card>
      <Group>이동</Group>
      <Card>
        <Row title="집에서 듣는 수업" sub="켜면 이동 블록이 안 생겨요">
          <Switch label="집에서 듣는 수업" on={d.isHome} onChange={(isHome) => setD({ ...d, isHome })} />
        </Row>
        {!d.isHome && (
          <div role="radiogroup" aria-label="이동 방향">
            <Field label="이동 방향">
              <div className="flex flex-wrap gap-1.5">
                {([['both', '가고 오기'], ['before', '가는 길만'], ['after', '오는 길만']] as const).map(([m, label]) => {
                  const on = (d.travelMode ?? 'both') === m;
                  return (
                    <button key={m} type="button" role="radio" aria-checked={on} onClick={() => setD({ ...d, travelMode: m })} className="min-h-9 rounded-full border px-3 text-[14px] font-semibold" style={on ? { background: C.ink, color: '#fff', borderColor: C.ink } : { borderColor: C.line, color: C.ink2, background: '#fff' }}>
                      {label}
                    </button>
                  );
                })}
              </div>
            </Field>
          </div>
        )}
        {!d.isHome && (
          <Row title="이동 시간(한쪽)" chevron={false}>
            <Stepper label="이동 시간" value={`${d.travelMinutes}분`} onMinus={() => setD({ ...d, travelMinutes: Math.max(0, d.travelMinutes - 5) })} onPlus={() => setD({ ...d, travelMinutes: Math.min(120, d.travelMinutes + 5) })} minusDisabled={d.travelMinutes <= 0} />
          </Row>
        )}
      </Card>
      <Group>메모</Group>
      <Card>
        <Field label="메모 (장소 등, 선택)">
          <TextInput label="메모" value={d.memo ?? ''} onChange={(memo) => setD({ ...d, memo: memo || null })} maxLength={200} placeholder="예: 해솔음악학원" />
        </Field>
      </Card>
      {!isNew && <DangerZone label="이 학원·장소 지우기" reason={reason} onClick={() => setConfirmDel(true)} />}
      {iconOpen && <IconSheet value={d.emoji} firstGroup="activity" onPick={(emoji) => { setD({ ...d, emoji }); setIconOpen(false); }} onClose={() => setIconOpen(false)} />}
      {confirmDel && (
        <ConfirmDialog
          title={`"${d.name}"을 지울까요?`}
          body="학원·장소 목록에서 지워요."
          confirmLabel="지우기"
          danger
          onConfirm={() => {
            if (found) void mutate({ remove: { kidActivities: [found] } }, '지웠어요');
            setConfirmDel(false);
            nav.back();
          }}
          onCancel={() => setConfirmDel(false)}
        />
      )}
    </>
  );
}
