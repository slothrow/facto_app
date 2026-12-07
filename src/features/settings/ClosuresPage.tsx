// 설정 > 휴원·행사(PROMPTS_25 S3): 휴원과 행사를 한 목록으로 날짜순. 다가오는 날만 펼치고 지난 날은 접는다.
import { useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { todayStr } from '../../app/RosterContext.tsx';
import { deleteClosure, upsertClosure } from '../../app/mutations.ts';
import { ClosureForm } from '../../components/ClosureForm.tsx';
import { ChevronRight } from '../../components/icons.tsx';
import { BottomSheet, Button, ConfirmDialog } from '../../components/ui.tsx';
import { WEEKDAY_NAMES } from '../../engine/label.ts';
import { shortDateDay } from '../../engine/timeFmt.ts';
import type { Weekday } from '../../engine/types.ts';
import type { ClosureRow } from '../../storage/types.ts';
import { Lead, ListGroup, ScreenHeader, SettingsRow } from './SettingsParts.tsx';
import { pastClosures, rowTitle, upcomingClosures } from './settingsModel.ts';

const Badge = ({ kind }: { kind: ClosureRow['kind'] }) => (
  <span className={`shrink-0 rounded-md px-2 py-0.5 text-[12px] font-extrabold ${kind === 'closed' ? 'bg-danger-soft text-danger' : 'bg-[#FFF3C4] text-[#7A5A00]'}`}>{kind === 'closed' ? '휴원' : '행사'}</span>
);

export function ClosuresPage() {
  const { data, commit } = useAppData();
  const today = todayStr();
  const [editing, setEditing] = useState<Partial<ClosureRow> | null>(null);
  const [deleting, setDeleting] = useState<ClosureRow | null>(null);
  const [pastOpen, setPastOpen] = useState(false);
  const upcoming = upcomingClosures(data.closures, today);
  const past = pastClosures(data.closures, today);

  const when = (c: ClosureRow) =>
    `${shortDateDay(c.startDate, today)}${c.endDate !== c.startDate ? ` ~ ${shortDateDay(c.endDate, today)}` : ''}${
      c.weekdays && c.weekdays.length ? ` · ${c.weekdays.map((w) => WEEKDAY_NAMES[w as Weekday]).join('·')}만` : ''
    }`;
  const row = (c: ClosureRow) => (
    <SettingsRow key={c.id} title={c.label} summary={when(c)} onClick={() => setEditing(c)} right={<Badge kind={c.kind} />} />
  );

  return (
    <div>
      <ScreenHeader title={rowTitle('closures')} />
      <Lead>정규수업을 쉬는 날은 휴원, 수업은 하고 달력에 적어 두는 날은 행사예요.</Lead>
      <div className="space-y-3">
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-extrabold text-ink2">다가오는 날</h2>
          {upcoming.length > 0 ? (
            <ListGroup>{upcoming.map(row)}</ListGroup>
          ) : (
            <p className="rounded-box border border-line bg-surface px-4 py-4 text-[15px] text-ink2">다가오는 휴원·행사가 없어요.</p>
          )}
        </section>
        {past.length > 0 && (
          <ListGroup>
            <SettingsRow
              title={`지난 날 ${past.length}개`}
              onClick={() => setPastOpen((o) => !o)}
              chevron={false}
              right={<ChevronRight className={`h-[18px] w-[18px] shrink-0 text-ink3 transition-transform ${pastOpen ? 'rotate-90' : ''}`} />}
            />
            {pastOpen && past.map(row)}
          </ListGroup>
        )}
        <div className="flex gap-2">
          <Button className="flex-1 !min-h-12 text-[16px] font-extrabold" onClick={() => setEditing({ kind: 'closed' })}>
            + 휴원
          </Button>
          <Button className="flex-1 !min-h-12 text-[16px] font-extrabold" onClick={() => setEditing({ kind: 'event' })}>
            + 행사
          </Button>
        </div>
      </div>

      {editing && (
        <BottomSheet title={editing.id ? '고치기' : editing.kind === 'event' ? '행사 추가' : '휴원 추가'} onClose={() => setEditing(null)}>
          <ClosureForm
            kindFixed={editing.kind ?? 'closed'}
            initial={editing}
            submitLabel="저장"
            onCancel={() => setEditing(null)}
            onSubmit={async (r) => {
              if (await commit(upsertClosure(data, r))) setEditing(null);
            }}
          />
          {editing.id && (
            <Button variant="ghost" className="mt-2 w-full text-danger" onClick={() => { setDeleting(editing as ClosureRow); setEditing(null); }}>
              지우기
            </Button>
          )}
        </BottomSheet>
      )}
      {deleting && (
        <ConfirmDialog
          title="삭제할까요?"
          body={`"${deleting.label}"을(를) 지웁니다. 휴원일이면 이후 수업 날짜가 다시 계산됩니다.`}
          confirmLabel="삭제"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            await commit(deleteClosure(data, deleting.id), '지웠어요');
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}
