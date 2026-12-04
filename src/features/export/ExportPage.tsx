// 달력 만들기 탭. SPEC 8.2.
import { format } from 'date-fns';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { scheduleFor } from '../../app/scheduleInput.ts';
import { navigate } from '../../app/router.ts';
import { confirmMonth, isConfirmedMonth } from '../../app/mutations.ts';
import { snapshotMonth } from '../../engine/schedule.ts';
import { DateNav } from '../../components/DateNav.tsx';
import { AlertIcon, ChevronLeft, ChevronRight } from '../../components/icons.tsx';
import { BottomSheet, Button, Field, inputClass } from '../../components/ui.tsx';
import { addMonthsYm, monthEnd, monthStart } from '../../engine/dates.ts';
import { monthName } from '../../engine/label.ts';
import type { ExportHistoryRow } from '../../storage/types.ts';
import {
  HISTORY_LAYOUT,
  HISTORY_RATIO,
  POSTER_HEIGHT,
  POSTER_WIDTH,
  addExportHistory,
  defaultStartMonth,
  defaultTitle,
  draftMonthsIn,
  eventLabelsByDate,
  eventsInPeriod,
  fileNameFor,
  pairOf,
} from './exportModel.ts';
import { NoticeEditor } from './NoticeEditor.tsx';
import { noticeEqual, noticeOf, parseNoticeText, serializeNotice, type NoticeItems } from '../../engine/notice.ts';
import { downloadBlob, renderPng, shareOrDownload } from './imageExport.ts';
import { ScaledPreview } from './ScaledPreview.tsx';
import { Poster } from './Poster.tsx';

const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
const pairLabel = (ym: string) => {
  const [a, b] = pairOf(ym);
  return `${a.slice(0, 4)}년 ${monthName(a)} · ${b.slice(0, 4) !== a.slice(0, 4) ? `${b.slice(0, 4)}년 ` : ''}${monthName(b)}`;
};

export function ExportPage() {
  const { data, commit, showToast } = useAppData();
  const todayYm = format(new Date(), 'yyyy-MM');

  const [startMonth, setStartMonth] = useState(() => defaultStartMonth(data, todayYm));
  const [title, setTitle] = useState(() => defaultTitle(startMonth));
  const [titleEdited, setTitleEdited] = useState(false);
  const [highlight, setHighlight] = useState('');
  const settingsNotice = useMemo(() => noticeOf(data.settings), [data.settings]);
  const [notice, setNotice] = useState(settingsNotice);
  const [overflow, setOverflow] = useState(false);
  const [busy, setBusy] = useState<null | 'save' | 'share'>(null);

  const periodEvents = useMemo(() => eventsInPeriod(data, startMonth), [data, startMonth]);
  const [selectedEvents, setSelectedEvents] = useState<Set<string>>(new Set());
  // 기간이 바뀌면 "이미지에 표시"로 저장된 행사를 기본 선택
  useEffect(() => {
    setSelectedEvents(new Set(periodEvents.filter((e) => e.showOnCalendar).map((e) => e.id)));
  }, [periodEvents]);

  const changeStart = (ym: string) => {
    setStartMonth(ym);
    if (!titleEdited) setTitle(defaultTitle(ym));
  };

  const [m1, m2] = pairOf(startMonth);
  const output = useMemo(() => scheduleFor(data, { from: monthStart(m1), to: monthEnd(m2) }), [data, m1, m2]);
  const eventMap = useMemo(() => eventLabelsByDate(periodEvents, selectedEvents), [periodEvents, selectedEvents]);
  const drafts = draftMonthsIn(data, startMonth);

  const posterRef = useRef<HTMLDivElement | null>(null);
  const [editing, setEditing] = useState<null | 'title' | 'highlight' | 'notice' | 'events'>(null);

  const record = () =>
    commit(
      addExportHistory(
        data,
        // 비율·배치는 화면에서 고르지 않는다(항상 1:1·나란히). 표 칸을 위해 고정값만 남긴다
        { startMonth, title, highlightText: highlight, noticeText: serializeNotice(notice), ratio: HISTORY_RATIO, layout: HISTORY_LAYOUT },
        new Date().toISOString(),
      ),
      '내보낸 기록을 저장했어요',
    );

  const run = async (kind: 'save' | 'share') => {
    if (!posterRef.current) return;
    setBusy(kind);
    try {
      const blob = await renderPng(posterRef.current, POSTER_WIDTH, POSTER_HEIGHT);
      const name = fileNameFor(startMonth);
      if (kind === 'save') {
        downloadBlob(blob, name);
        await record();
      } else {
        const result = await shareOrDownload(blob, name, title);
        if (result === 'cancelled') return;
        if (result === 'downloaded') showToast('이 브라우저는 바로 공유가 안 돼서 이미지로 저장했어요');
        await record();
      }
    } catch (e) {
      showToast(`이미지를 만들지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const loadHistory = (h: ExportHistoryRow) => {
    setStartMonth(h.startMonth);
    setTitle(h.title);
    setTitleEdited(true);
    setHighlight(h.highlightText);
    // 예전 기록의 안내 글·비율·배치: 글은 두 목록으로 옮겨 읽고, 비율·배치는 무시한다
    setNotice(parseNoticeText(h.noticeText));
    showToast('지난 문구를 불러왔어요');
  };

  const last = data.exportHistory[0];
  const rows: { id: 'title' | 'highlight' | 'notice' | 'events'; label: string; value: string }[] = [
    { id: 'title', label: '제목', value: title },
    { id: 'highlight', label: '강조 안내', value: highlight.trim() ? highlight.trim().replace(/\n/g, ' ') : '없음' },
    { id: 'notice', label: '보강·결제 안내', value: noticeSummary(notice) },
    { id: 'events', label: '행사 표시', value: periodEvents.length === 0 ? '행사 없음' : `${selectedEvents.size}/${periodEvents.length}개 표시` },
  ];

  const confirmDrafts = async () => {
    let next = data;
    for (const ym of drafts) {
      if (isConfirmedMonth(next, ym)) continue;
      const out = scheduleFor(next, { from: monthStart(ym), to: monthEnd(ym) });
      next = confirmMonth(next, ym, snapshotMonth(out, ym), new Date().toISOString());
    }
    await commit(next, `${drafts.map(monthName).join('·')}을 확정했어요`);
  };

  return (
    <div>
      <header className="mb-1 flex min-h-11 items-center gap-1">
        <button type="button" onClick={() => navigate('/plan')} aria-label="체험/보강으로 돌아가기" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
          <ChevronLeft className="h-[22px] w-[22px]" />
        </button>
        <h1 className="text-[24px] font-extrabold tracking-[-0.4px]">안내 달력</h1>
      </header>
      <DateNav title={pairLabel(startMonth)} prevLabel="이전 달" nextLabel="다음 달" onPrev={() => changeStart(addMonthsYm(startMonth, -1))} onNext={() => changeStart(addMonthsYm(startMonth, 1))} />

      {drafts.length > 0 && (
        <div className="mb-2 flex items-center gap-2 rounded-ctl border border-line bg-surface pl-3">
          <span className="min-w-0 flex-1 text-[15px] font-bold">{drafts.map(monthName).join('·')}이 아직 초안이에요</span>
          <Button variant="ghost" className="shrink-0 !text-pri" onClick={() => void confirmDrafts()}>
            확정
          </Button>
        </div>
      )}

      <ScaledPreview width={POSTER_WIDTH} height={POSTER_HEIGHT}>
        <Poster
          ref={posterRef}
          academyName={data.settings.academyName}
          slogan={data.settings.slogan}
          title={title}
          highlight={highlight}
          notice={notice}
          startMonth={startMonth}
          days={output.days}
          events={eventMap}
          onOverflow={setOverflow}
        />
      </ScaledPreview>

      {overflow && (
        <p className="mt-2 flex items-start gap-1.5 rounded-ctl bg-danger-soft p-3 text-[15px] text-danger">
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
          내용이 이미지 밖으로 넘쳐요. 안내 항목을 줄여 보세요.
        </p>
      )}

      <ul className="mt-3 divide-y divide-line2 overflow-hidden rounded-box border border-line bg-surface">
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => setEditing(r.id)} className="flex min-h-[54px] w-full items-center gap-3 px-4 text-left hover:bg-hover">
              <span className="w-[6.5rem] shrink-0 text-[13px] font-extrabold text-ink2">{r.label}</span>
              <span className="min-w-0 flex-1 truncate text-[15px]">{r.value}</span>
              <ChevronRight className="h-[18px] w-[18px] shrink-0 text-ink3" />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button onClick={() => run('save')} disabled={busy !== null}>
          {busy === 'save' ? '만드는 중…' : '이미지 저장'}
        </Button>
        <Button variant="primary" onClick={() => run('share')} disabled={busy !== null}>
          {busy === 'share' ? '만드는 중…' : '공유하기'}
        </Button>
      </div>

      {last && (
        <div className="mt-3 flex items-center gap-2 text-[13px] text-ink2">
          <span className="min-w-0 flex-1 truncate">
            지난번 보낸 것 · {pairLabel(last.startMonth)} · {format(new Date(last.createdAt), 'M/d')}
          </span>
          <Button variant="ghost" className="shrink-0" onClick={() => loadHistory(last)}>
            불러오기
          </Button>
        </div>
      )}

      {editing === 'title' && (
        <BottomSheet title="제목" onClose={() => setEditing(null)}>
          <input
            className={inputClass}
            value={title}
            aria-label="제목"
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleEdited(true);
            }}
          />
        </BottomSheet>
      )}
      {editing === 'highlight' && (
        <BottomSheet title="강조 안내" onClose={() => setEditing(null)}>
          <Field label="행사, 시간표 조정 등" hint="비워 두면 표시하지 않아요.">
            <textarea className={`${inputClass} min-h-24 py-2 leading-relaxed`} value={highlight} onChange={(e) => setHighlight(e.target.value)} placeholder="예: 1월 4일~8일은 겨울방학입니다." />
          </Field>
        </BottomSheet>
      )}
      {editing === 'notice' && (
        <BottomSheet title="보강·결제 안내" onClose={() => setEditing(null)}>
          <NoticeEditor value={notice} onChange={setNotice} />
          {!noticeEqual(notice, settingsNotice) && (
            <Button className="mt-3 w-full" onClick={() => setNotice(settingsNotice)}>
              기본 문구로 되돌리기
            </Button>
          )}
        </BottomSheet>
      )}
      {editing === 'events' && (
        <BottomSheet title="행사 표시" onClose={() => setEditing(null)}>
          {periodEvents.length === 0 ? (
            <p className="text-[15px] text-ink2">이 기간에 등록된 행사가 없어요.</p>
          ) : (
            <ul>
              {periodEvents.map((e) => (
                <li key={e.id}>
                  <label className="flex min-h-11 items-center gap-3 text-[15px]">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-pri"
                      checked={selectedEvents.has(e.id)}
                      onChange={(ev) => {
                        const next = new Set(selectedEvents);
                        if (ev.target.checked) next.add(e.id);
                        else next.delete(e.id);
                        setSelectedEvents(next);
                      }}
                    />
                    <span>
                      <span className="text-ink2">{md(e.startDate)}</span> {e.label}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </BottomSheet>
      )}
    </div>
  );
}

/** 보강·결제 안내를 한 줄로("보강 3 · 결제 3") */
function noticeSummary(n: NoticeItems): string {
  return `보강 ${n.makeup.length} · 결제 ${n.payment.length}`;
}
