// 반편성 연습판(PROMPTS_26). 지금 시간표와 같은 모양의 격자에서 그 자리에서 바로 반을 만들고·옮기고·지우고·이름을 쓴다.
// 실제 반·학생에는 영향이 없다(시안 표 sim_*만 바뀐다). 고칠 때마다 바로 저장.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { pickDraft, pickedDraft } from '../../app/simPick.ts';
import { todayStr, useRoster } from '../../app/RosterContext.tsx';
import { TONE_HEAD, gradeTone } from '../../components/ClassChip.tsx';
import { BottomSheet, Button, ConfirmDialog, inputClass } from '../../components/ui.tsx';
import { shortTime, toMinutes } from '../../engine/classTime.ts';
import { classGradeCodeOn } from '../../engine/grade.ts';
import { liveClasses, type SimDraft } from '../../engine/simulator/index.ts';
import type { Weekday } from '../../engine/types.ts';
import { ClassBoard, type BoardClass } from '../roster/board/ClassBoard.tsx';
import { BOARD_GRADES, boardGradeLabel, boardRange, draftFromRealText, eulReul, emptyDraft, latestDraftId, nextDraftName, simMinutes, splitNames, uniqueName } from '../roster/board/boardModel.ts';
import { WEEKDAY_NAMES } from '../roster/rosterModel.ts';
import { draftInsertChange, draftOf, draftRemoveChange } from './simModel.ts';
import { cloneDraft } from '../../engine/simulator/index.ts';
import { addBoardClass, addBoardNames, dropBoardClass, dropBoardMember, eraseBoardClass, memberText, setBoardGrade, setBoardLength, visibleMembers } from './boardOps.ts';
import { useSimEditor } from './useSimEditor.ts';
import { NameGuide, GUIDE_FIRST_OPENS, bumpGuideOpens } from './NameGuide.tsx';

const editedText = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()} 고침`;
};

export function BoardEditor() {
  const { roster } = useRoster();
  const [, bump] = useState(0);
  const ids = roster.simDrafts.map((d) => d.id);
  const picked = pickedDraft();
  const draftId = picked && ids.includes(picked) ? picked : latestDraftId(roster.simDrafts);
  const [sheet, setSheet] = useState(false);

  if (!draftId) {
    return (
      <div className="space-y-3">
        <Card2>
          <p className="text-[15px] text-ink2">아직 시안이 없어요. 새 시안으로 시작해 보세요. 여기서 무엇을 해도 실제 반·학생은 그대로예요.</p>
          <Button variant="primary" className="mt-3 w-full" onClick={() => setSheet(true)}>
            새 시안 만들기
          </Button>
        </Card2>
        {sheet && <DraftSheet current={null} onClose={() => setSheet(false)} onPick={(id) => { pickDraft(id); bump((n) => n + 1); }} />}
      </div>
    );
  }
  return <Board key={draftId} draftId={draftId} onPick={(id) => { pickDraft(id); bump((n) => n + 1); }} sheet={sheet} setSheet={setSheet} />;
}

const Card2 = ({ children }: { children: React.ReactNode }) => <div className="rounded-box border border-line bg-surface p-4">{children}</div>;

type Notice = { text: string; key: number } | null;

function Board({ draftId, onPick, sheet, setSheet }: { draftId: string; onPick: (id: string) => void; sheet: boolean; setSheet: (b: boolean) => void }) {
  const { roster } = useRoster();
  const { showToast } = useAppData();
  const ed = useSimEditor(draftId);
  const d = ed.d;
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [extraTop, setExtraTop] = useState(0);
  const [guideOpen, setGuideOpen] = useState(() => bumpGuideOpens() <= GUIDE_FIRST_OPENS);
  // 아래 줄 높이(이름표가 늘면 같이 늘어난다): 화면 아래 여백 + 선택한 반이 가려지지 않게(B4)
  const barRef = useRef<HTMLDivElement>(null);
  const [barH, setBarH] = useState(0);
  const [vvTick, setVvTick] = useState(0);

  // 되돌리기 알림은 5초 뒤 사라진다
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (selected) inputRef.current?.focus();
  }, [selected]);
  useEffect(() => {
    const el = barRef.current;
    if (!el) {
      setBarH(0);
      return;
    }
    const ro = new ResizeObserver(() => setBarH(el.getBoundingClientRect().height));
    ro.observe(el);
    setBarH(el.getBoundingClientRect().height);
    return () => ro.disconnect();
  }, [selected]);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const f = () => setVvTick((n) => n + 1);
    vv.addEventListener('resize', f);
    return () => vv.removeEventListener('resize', f);
  }, []);
  const selCount = selected ? d?.members.filter((m) => m.simClassId === selected).length : 0;
  useEffect(() => {
    if (!selected || !barH) return;
    const el = document.querySelector(`[data-class="${selected}"]`);
    if (!el) return;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const over = el.getBoundingClientRect().bottom - (vh - barH - 10);
    if (over > 0) window.scrollBy({ top: over });
  }, [selected, selCount, barH, vvTick]);

  const view = useMemo(() => {
    if (!d) return null;
    const live = liveClasses(d);
    const date = d.draft.baseDate;
    const classes: BoardClass[] = live.map((c) => {
      const mem = visibleMembers(d, c.id);
      return {
        id: c.id,
        weekday: c.weekday,
        startTime: c.startTime,
        minutes: simMinutes(c),
        gradeCode: classGradeCodeOn(c, date),
        count: mem.length,
        names: mem.map((m) => ({ key: m.id, text: memberText(m, roster) })),
      };
    });
    const range = boardRange(classes, extraTop);
    return { live, classes, range, kids: classes.reduce((n, c) => n + c.count, 0) };
  }, [d, roster, extraTop]);

  if (!d || !view) return <p className="py-8 text-center text-[15px] text-ink3">시안을 찾을 수 없어요.</p>;
  const sel = selected ? d.classes.find((c) => c.id === selected && view.live.some((x) => x.id === c.id)) : null;
  const selView = sel ? view.classes.find((c) => c.id === sel.id) : null;

  const run = (next: SimDraft | null, message?: string) => {
    if (!next) return;
    ed.apply(next);
    if (message) setNotice({ text: message, key: Date.now() });
  };

  const onEmpty = (weekday: Weekday, startMin: number) => {
    if (selected) {
      setSelected(null);
      return;
    }
    const r = addBoardClass(d, weekday, startMin);
    if (!r) {
      showToast('자리가 없어요');
      return;
    }
    ed.apply(r.next);
    setSelected(r.id);
  };

  const onDrop = (id: string, weekday: Weekday, startMin: number) => {
    const c = d.classes.find((x) => x.id === id);
    if (!c) return;
    if (c.weekday === weekday && toMinutes(c.startTime) === startMin) return;
    const next = dropBoardClass(d, id, weekday, startMin);
    if (!next) {
      showToast('자리가 없어요');
      return;
    }
    run(next, '반을 옮겼어요');
  };

  const onName = (classId: string, n: { key: string; text: string }) => {
    if (classId !== selected) {
      setSelected(classId);
      return;
    }
    // 반 칸 안 이름은 눌러도 빠지지 않는다(실수 방지). 빼기는 아래 이름표 ×로만
    void n;
  };

  const removeMember = (id: string, text: string) => {
    const nm = text.split(' ')[0];
    run(dropBoardMember(d, id), `${nm}${eulReul(nm)} 뺐어요`);
  };

  const submit = () => {
    const names = splitNames(text);
    if (!sel || names.length === 0) return;
    ed.apply(addBoardNames(d, sel.id, names));
    setText('');
    inputRef.current?.focus();
  };

  const draftHeader = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => setSheet(true)}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded-ctl border border-line bg-surface px-3 text-left"
        aria-label="시안 고르기"
      >
        <span className="truncate text-[16px] font-extrabold">{d.draft.name}</span>
        <span aria-hidden className="text-[12px] text-ink3">▾</span>
      </button>
      <span className="shrink-0 rounded-full bg-seg px-2.5 py-1 text-[12px] font-bold text-ink2" title="여기서 무엇을 해도 실제 반·학생은 그대로예요">연습판</span>
    </div>
  );

  return (
    <div className="space-y-2" style={{ paddingBottom: sel ? barH + 24 : undefined }} onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
      {draftHeader}
      {view.range.start > 6 * 60 && (
        <button type="button" onClick={() => setExtraTop((n) => n + 1)} className="min-h-9 w-full rounded-ctl text-[12.5px] font-bold text-ink2 hover:bg-hover">
          ▲ 더 이른 시각
        </button>
      )}
      <ClassBoard
        classes={view.classes}
        range={view.range}
        todayWd={-1}
        selectedId={sel?.id ?? null}
        onClassClick={(id) => setSelected(id)}
        onName={onName}
        onEmpty={onEmpty}
        onDrop={onDrop}
        resolveDrop={(id, wd, startMin) => (dropBoardClass(d, id, wd, startMin) ? startMinFixed(d, id, wd, startMin) : null)}
        labelOf={(c) => `${WEEKDAY_NAMES[c.weekday]} ${c.startTime} 반`}
      />
      <p className="px-1 text-[12.5px] text-ink3">
        반 {view.classes.length} · 아이 {view.kids} · 빈칸 누르면 새 반
      </p>

      {(sel || notice) && (
        <div className="fixed inset-x-0 z-40" style={{ bottom: sel ? 0 : 'calc(5.5rem + env(safe-area-inset-bottom))' }}>
          <div className="mx-auto max-w-[640px] px-2">
            {notice && (
              <div className="mb-2 flex items-center justify-between rounded-ctl bg-ink px-3 py-2 text-[14px] text-white shadow-lg" role="status">
                <span>{notice.text}</span>
                <button
                  type="button"
                  className="min-h-9 px-2 font-extrabold text-[#9DB4FF]"
                  onClick={() => {
                    ed.undo();
                    setNotice(null);
                  }}
                >
                  되돌리기
                </button>
              </div>
            )}
            {sel && selView && (
              <div ref={barRef} className="rounded-t-box border border-b-0 border-line bg-surface p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]" style={{ boxShadow: '0 -4px 16px rgba(0,0,0,.06)' }} onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold">
                    {WEEKDAY_NAMES[sel.weekday]} {shortTime(sel.startTime)} 반
                  </span>
                  {[50, 90].map((m) => (
                    <Chip key={m} on={simMinutes(sel) === m} onClick={() => run(setBoardLength(d, sel.id, m))}>
                      {m}분
                    </Chip>
                  ))}
                  {![50, 90].includes(simMinutes(sel)) && <Chip on>{simMinutes(sel)}분</Chip>}
                  <button type="button" className="min-h-11 px-2 text-[14px] font-extrabold text-danger" onClick={() => { run(eraseBoardClass(d, sel.id), '반을 지웠어요'); setSelected(null); }}>
                    반 지우기
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-6 gap-1.5">
                  {BOARD_GRADES.map((g) => {
                    const on = classGradeCodeOn(sel, d.draft.baseDate) === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={on}
                        onClick={() => run(setBoardGrade(d, sel.id, g, d.draft.baseDate))}
                        className={`min-h-11 rounded-ctl border border-transparent text-[14px] font-extrabold ${TONE_HEAD[gradeTone(g)]}`}
                        style={on ? { boxShadow: '0 0 0 2px rgba(31,58,138,.55), 0 2px 8px rgba(31,58,138,.2)' } : undefined}
                      >
                        {boardGradeLabel(g)}
                      </button>
                    );
                  })}
                </div>
                <form
                  className="mt-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit();
                  }}
                >
                  <div
                    className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-ctl border-2 border-pri bg-surface p-1.5"
                    onClick={() => inputRef.current?.focus()}
                  >
                    {visibleMembers(d, sel.id).map((m) => {
                      const t = memberText(m, roster);
                      return (
                        <span key={m.id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-pri-soft py-0.5 pr-0.5 pl-2.5 text-[14px] font-bold text-pri">
                          <span className="min-w-0 break-words">{t}</span>
                          <button type="button" aria-label={`${t} 빼기`} onClick={(e) => { e.stopPropagation(); removeMember(m.id, t); }} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[16px] hover:bg-white/60">
                            ×
                          </button>
                        </span>
                      );
                    })}
                    <input
                      ref={inputRef}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      enterKeyHint="done"
                      autoComplete="off"
                      placeholder="이름 쓰고 Enter"
                      aria-label="아이 이름"
                      className="h-9 min-w-[7rem] flex-1 bg-transparent px-1 text-[16px] outline-none focus:outline-none focus-visible:outline-none"
                      style={{ outline: "none", boxShadow: "none" }}
                    />
                  </div>
                </form>
                <NameGuide open={guideOpen} onToggle={() => setGuideOpen((o) => !o)} />
              </div>
            )}
          </div>
        </div>
      )}

      {sheet && <DraftSheet current={d} onClose={() => setSheet(false)} onPick={onPick} />}
    </div>
  );
}

/** 끄는 중 미리보기에 쓸 최종 시작(분) */
function startMinFixed(d: SimDraft, id: string, weekday: Weekday, startMin: number): number | null {
  const next = dropBoardClass(d, id, weekday, startMin);
  const c = next?.classes.find((x) => x.id === id);
  return c ? toMinutes(c.startTime) : null;
}

function Chip({ on, onClick, children }: { on?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-ctl border px-3 text-[14px] font-extrabold ${on ? 'border-pri bg-pri-soft text-pri' : 'border-line bg-surface text-ink2'}`}
    >
      {children}
    </button>
  );
}

function DraftSheet({ current, onClose, onPick }: { current: SimDraft | null; onClose: () => void; onPick: (id: string) => void }) {
  const { roster, mutate } = useRoster();
  const names = roster.simDrafts.map((x) => x.name);
  const [mode, setMode] = useState<'list' | 'rename' | 'delete'>('list');
  const [name, setName] = useState(current?.draft.name ?? '');
  const now = () => new Date().toISOString();
  const defaultName = nextDraftName(names, current?.draft.name);
  const [newName, setNewName] = useState(defaultName);
  const base = todayStr();

  const sorted = [...roster.simDrafts].sort((a, b) => b.editedAt.localeCompare(a.editedAt));
  const classCount = (id: string) => {
    const dd = draftOf(roster, id);
    return dd ? liveClasses(dd).length : 0;
  };

  const create = async (made: SimDraft) => {
    if (await mutate(draftInsertChange(made), '시안을 만들었어요')) {
      onPick(made.draft.id);
      onClose();
    }
  };
  const finalName = () => uniqueName(names, newName.trim() || defaultName);

  if (mode === 'rename' && current) {
    return (
      <BottomSheet title="이름 바꾸기" onClose={onClose}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const n = name.trim();
            if (!n) return;
            if (await mutate({ upsert: { simDrafts: [{ ...current.draft, name: n, editedAt: now() }] } }, '이름을 바꿨어요')) onClose();
          }}
        >
          <input className={`${inputClass} h-12 w-full`} value={name} onChange={(e) => setName(e.target.value)} aria-label="시안 이름" autoFocus />
          <Button variant="primary" className="w-full" type="submit" disabled={!name.trim()}>
            저장
          </Button>
        </form>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title="시안" onClose={onClose}>
      <div className="space-y-4">
        {sorted.length > 0 && (
          <ul className="divide-y divide-line2 rounded-box border border-line">
            {sorted.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(x.id);
                    onClose();
                  }}
                  className="flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-extrabold">{x.name}</span>
                    <span className="block text-[12.5px] text-ink3">
                      {editedText(x.editedAt)} · 반 {classCount(x.id)}
                    </span>
                  </span>
                  {current?.draft.id === x.id && <span className="text-[18px] font-extrabold text-pri">✓</span>}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2">
          <p className="text-[13px] font-extrabold text-ink2">새 시안</p>
          <input className={`${inputClass} h-11 w-full`} value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="새 시안 이름" />
          {current && (
            <Option title={`${current.draft.name} 복사해서 시작`} sub="지금 보고 있는 시안 그대로" onClick={() => void create(cloneDraft(current, finalName(), now()))} />
          )}
          <Option title="지금 시간표 복사" sub="실제 반과 아이 이름을 가져와요" onClick={() => void create(draftFromRealText(roster, base, finalName(), now()))} />
          <Option title="빈 시간표로 시작" sub="월~금 3:30 · 4:30 · 5:30 빈 반 3개씩" onClick={() => void create(emptyDraft(finalName(), base, now()))} />
        </div>

        {current && (
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => { setName(current.draft.name); setMode('rename'); }}>이름 바꾸기</Button>
            <Button className="text-danger" onClick={() => setMode('delete')}>
              지우기
            </Button>
          </div>
        )}
      </div>
      {mode === 'delete' && current && (
        <ConfirmDialog
          title={`${current.draft.name}을(를) 지울까요?`}
          body="이 시안의 반과 이름이 모두 사라져요. 실제 반·학생은 그대로예요."
          confirmLabel="지우기"
          danger
          onCancel={() => setMode('list')}
          onConfirm={async () => {
            const rest = sorted.filter((x) => x.id !== current.draft.id);
            if (await mutate(draftRemoveChange(current), '시안을 지웠어요')) {
              onPick(rest[0]?.id ?? '');
              onClose();
            }
          }}
        />
      )}
    </BottomSheet>
  );
}

function Option({ title, sub, onClick }: { title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full flex-col items-start justify-center rounded-ctl border border-line bg-surface px-3 text-left hover:bg-hover">
      <span className="text-[15px] font-extrabold">{title}</span>
      <span className="text-[12.5px] text-ink3">{sub}</span>
    </button>
  );
}

