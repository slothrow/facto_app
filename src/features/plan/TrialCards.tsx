// 체험수업 카드: 메모 한 칸(시간도 손으로: 7시, 6:40, 6시반…). 양식 없이 적고 자동 저장, 길게 눌러 지우기.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRoster } from '../../app/RosterContext.tsx';
import { PlusIcon } from '../../components/icons.tsx';
import { Button, ConfirmDialog } from '../../components/ui.tsx';
import { gradeTone, TONE_HEAD, TONE_EDGE } from '../../components/ClassChip.tsx';
import { shortTime } from '../../engine/classTime.ts';
import { classGradeCodeOn } from '../../engine/grade.ts';
import { classGradeLabel } from '../roster/rosterModel.ts';
import { useLongPress } from '../../components/useLongPress.ts';
import type { TrialLessonRow } from '../../storage/rosterTypes.ts';
import { newTrial, similarTrial, trialsOfDay, trialText, withTrialText } from './planModel.ts';

const SAVE_DELAY = 700;

/** 반에 붙은 체험의 작은 표지("5:40반"). 그 반 학년 색 연한 바탕 */
function ClassTag({ classId, date }: { classId: string; date: string }) {
  const { roster } = useRoster();
  const cls = roster.classes.find((c) => c.id === classId);
  if (!cls) return null;
  const tone = gradeTone(classGradeCodeOn(cls, date));
  return (
    <span
      data-trial-class
      aria-label={`${shortTime(cls.startTime)} ${classGradeLabel(cls, date)}반 체험`}
      className={`mb-1 inline-block rounded-full border px-2 py-0.5 text-[12px] font-bold leading-tight text-ink ${TONE_HEAD[tone]} ${TONE_EDGE[tone]}`}
    >
      {shortTime(cls.startTime)}반
    </span>
  );
}

function TrialCard({
  row,
  isDraft,
  autoFocus,
  onDone,
  onFocused,
  checkDup,
}: {
  row: TrialLessonRow;
  isDraft: boolean;
  autoFocus?: boolean;
  onDone: () => void;
  onFocused?: () => void;
  /** 새 글이 비슷한 글과 겹치면 true(저장하지 않고 위쪽에서 확인을 띄운다) */
  checkDup?: (text: string, row: TrialLessonRow) => boolean;
}) {
  const { roster, mutate } = useRoster();
  const saved = trialText(roster, row);
  const [text, setText] = useState(saved);
  const [confirm, setConfirm] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const last = useRef(saved);
  const timer = useRef<number | null>(null);
  const press = useLongPress(() => setConfirm(true));

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  useEffect(() => {
    if (!autoFocus) return;
    ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    ref.current?.focus();
    onFocused?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);
  // 다른 곳에서 글이 바뀌면 따라간다(고치는 중이 아닐 때만)
  useEffect(() => {
    if (document.activeElement !== ref.current) {
      setText(saved);
      last.current = saved;
    }
  }, [saved]);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const flush = (value: string, fromBlur = false) => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    const v = value.trim();
    // 새 칸이 같은 날 비슷한 글과 겹치면 저장 전에 한 번 묻는다(입력 중 멈춤에는 묻지 않고 칸을 나갈 때 묻는다)
    if (isDraft && v && checkDup) {
      if (!fromBlur) return;
      if (checkDup(v, row)) return;
    }
    if (v === last.current.trim()) {
      if (!v && isDraft) onDone();
      return;
    }
    last.current = v;
    if (!v) {
      // 다 지우면 칸도 지운다(빈 칸을 남기지 않는다)
      if (!isDraft) void mutate({ remove: { trialLessons: [row] } }, '');
      onDone();
      return;
    }
    void mutate({ upsert: { trialLessons: [withTrialText(row, v)] } }, '');
    if (isDraft) onDone();
  };

  return (
    <>
      {!isDraft && row.classId && <ClassTag classId={row.classId} date={row.date} />}
      <textarea
        ref={ref}
        value={text}
        rows={1}
        aria-label="체험수업 메모"
        placeholder="예: 7시 이서윤 7세 엄마 010-…"
        onChange={(e) => {
          setText(e.target.value);
          if (timer.current) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => flush(e.target.value), SAVE_DELAY);
        }}
        onBlur={(e) => flush(e.target.value, true)}
        className="mb-1.5 block w-full resize-none overflow-hidden rounded-ctl border border-trial-edge bg-[#F6FAFE] px-3 py-2.5 text-[15px] leading-normal focus:border-pri focus:outline-none"
        {...press}
      />
      {confirm && (
        <ConfirmDialog
          title="이 체험수업을 지울까요?"
          confirmLabel="지우기"
          danger
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            if (!isDraft) void mutate({ remove: { trialLessons: [row] } }, '');
            onDone();
          }}
        />
      )}
    </>
  );
}

/**
 * 날짜의 체험 카드들과 [＋ 체험수업 칸 추가].
 * classId: 반 id면 그 반 체험만, null이면 반에 안 붙은 체험만, 'all'이면 그날 체험 전부(반에 붙은 것엔 표지).
 */
export function TrialCards({ date, classId, addLabel = '체험수업 칸 추가' }: { date: string; classId: string | null | 'all'; addLabel?: string }) {
  const { roster, mutate } = useRoster();
  const [drafts, setDrafts] = useState<TrialLessonRow[]>([]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [dup, setDup] = useState<{ existing: TrialLessonRow; text: string; draft: TrialLessonRow } | null>(null);
  const all = classId === 'all';
  const rows = all ? trialsOfDay(roster, date) : roster.trialLessons.filter((t) => t.date === date && (t.classId ?? null) === classId);
  const shown = new Set(rows.map((r) => r.id));
  const live = drafts.filter((d) => !shown.has(d.id));
  const dropDraft = (id: string) => setDrafts((x) => x.filter((y) => y.id !== id));
  const checkDup = all
    ? (text: string, draft: TrialLessonRow) => {
        const existing = similarTrial(roster, date, text, draft.id);
        if (!existing) return false;
        setDup({ existing, text, draft });
        return true;
      }
    : undefined;

  return (
    <div>
      {rows.map((r) => (
        <TrialCard key={r.id} row={r} isDraft={false} autoFocus={focusId === r.id} onFocused={() => setFocusId(null)} onDone={() => undefined} />
      ))}
      {live.map((d) => (
        <TrialCard key={d.id} row={d} isDraft autoFocus checkDup={checkDup} onDone={() => dropDraft(d.id)} />
      ))}
      <button
        type="button"
        onClick={() => setDrafts((x) => [...x, newTrial(date, all ? null : classId)])}
        className="flex h-[46px] w-full items-center justify-center gap-1.5 rounded-ctl border-[1.5px] border-dashed border-[#CDD2D9] text-[14.5px] font-bold text-ink2 hover:bg-hover"
      >
        <PlusIcon className="h-[18px] w-[18px]" />
        {addLabel}
      </button>
      {dup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(17,20,28,.38)] px-4" onClick={() => setDup(null)}>
          <div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-box bg-surface p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-1.5 text-[18px] font-extrabold">이 날 비슷한 체험이 이미 있어요</h2>
            <p className="mb-4 text-[15px] text-ink2">그래도 추가할까요?</p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                onClick={() => {
                  const id = dup.existing.id;
                  dropDraft(dup.draft.id);
                  setDup(null);
                  setFocusId(id);
                }}
              >
                그 칸 고치기
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  void mutate({ upsert: { trialLessons: [withTrialText(dup.draft, dup.text)] } }, '');
                  dropDraft(dup.draft.id);
                  setDup(null);
                }}
              >
                추가
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
