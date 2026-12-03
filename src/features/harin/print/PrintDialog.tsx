// 인쇄 설정 창(PC·태블릿, 시안 harin_print_v1 ①) + 인쇄용 문서를 따로 그려서 window.print().
// 앱 화면은 @media print에서 숨기고, 인쇄용 DOM(#harin-print-root)만 A4로 나온다. 글자 그대로 인쇄(PNG 아님).
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { HARIN_COLORS as C } from '../harinTheme.ts';
import { PrintDocument, planOf, type PrintProps } from './PrintDocument.tsx';

const PRINT_CSS = `
@page { size: A4 portrait; margin: 9mm; }
#harin-print-root { display: none; }
@media print {
  html, body { background: #fff !important; margin: 0 !important; }
  body > *:not(#harin-print-root) { display: none !important; }
  #harin-print-root { display: block !important; }
  #harin-print-root, #harin-print-root * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .harin-print-page { break-after: page; page-break-after: always; }
  .harin-print-page:last-child { break-after: auto; page-break-after: auto; }
}
`;

/** 인쇄용 문서를 body에 붙이고 글꼴이 준비되면 인쇄 창을 연다. 끝나면(afterprint) onDone */
function PrintRoot({ doc, onDone }: { doc: PrintProps; onDone: () => void }) {
  useEffect(() => {
    let cancelled = false;
    const after = () => {
      window.removeEventListener('afterprint', after);
      onDone();
    };
    void (async () => {
      try {
        await document.fonts?.load('24px "Jua"', doc.name || '시간표');
        await document.fonts?.ready;
      } catch {
        /* 글꼴을 못 불러와도 기본 글꼴로 인쇄 */
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (cancelled) return;
      window.addEventListener('afterprint', after);
      window.print();
    })();
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', after);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div id="harin-print-root">
      <style>{PRINT_CSS}</style>
      <PrintDocument {...doc} />
    </div>,
    document.body,
  );
}

type Poster = Omit<PrintProps, 'mode' | 'bg'>;

export function PrintDialog({ poster, onClose }: { poster: Poster; onClose: () => void }) {
  const [mode, setMode] = useState<'auto' | 'fit'>('auto');
  const [bg, setBg] = useState(false);
  const [printing, setPrinting] = useState(false);
  const pages = planOf({ ...poster, mode }).pages.length;
  const opt = (on: boolean) => ({ className: 'mb-2 flex w-full gap-2.5 rounded-xl border p-3 text-left', style: { borderColor: on ? C.ink : C.line, boxShadow: on ? `inset 0 0 0 1px ${C.ink}` : undefined } });
  const radio = (on: boolean) => <i className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded-full" style={{ border: on ? `5px solid ${C.ink}` : '2px solid #CFC6BA' }} />;
  return (
    <>
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(30,25,20,.35)] font-sans" onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-label="인쇄" className="w-[380px] max-w-[92vw] rounded-[18px] bg-white p-[18px] shadow-xl" style={{ color: C.ink }} onClick={(e) => e.stopPropagation()}>
          <h3 className="mb-1 text-[18px] font-bold">인쇄</h3>
          <p className="mb-3.5 text-[13px]" style={{ color: C.ink2 }}>
            {poster.name} · A4 세로
          </p>
          <div role="radiogroup" aria-label="인쇄 방식">
            <button type="button" role="radio" aria-checked={mode === 'auto'} onClick={() => setMode('auto')} {...opt(mode === 'auto')}>
              {radio(mode === 'auto')}
              <span>
                <b className="block text-[14.5px]">자동 (추천)</b>
                <span className="text-[12.5px]" style={{ color: C.ink2 }}>
                  숙제가 다 보이게. 한 장에 안 들어가면 2장으로 나눠요
                </span>
              </span>
            </button>
            <button type="button" role="radio" aria-checked={mode === 'fit'} onClick={() => setMode('fit')} {...opt(mode === 'fit')}>
              {radio(mode === 'fit')}
              <span>
                <b className="block text-[14.5px]">한 장에 맞추기</b>
                <span className="text-[12.5px]" style={{ color: C.ink2 }}>
                  글자가 작아질 수 있고, 다 안 들어간 숙제는 &quot;+N개&quot;
                </span>
              </span>
            </button>
          </div>
          <div className="flex items-center justify-between border-t py-2.5 text-[14px]" style={{ borderColor: C.line2 }}>
            <span>바탕색까지 인쇄</span>
            <button type="button" role="switch" aria-checked={bg} aria-label="바탕색까지 인쇄" onClick={() => setBg(!bg)} className="relative h-[26px] w-[42px] rounded-full" style={{ background: bg ? C.accent : '#E4DED6' }}>
              <span className="absolute top-[3px] h-5 w-5 rounded-full bg-white shadow" style={{ left: bg ? 19 : 3 }} />
            </button>
          </div>
          <p className="text-[12.5px]" style={{ color: C.ink3 }}>
            예상 {pages}장
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={onClose} className="h-[46px] w-[90px] shrink-0 rounded-xl text-[15px] font-bold" style={{ background: '#F4F1EC', color: C.ink2 }}>
              취소
            </button>
            <button type="button" onClick={() => setPrinting(true)} disabled={printing} className="h-[46px] min-w-0 flex-1 rounded-xl text-[15px] font-bold text-white disabled:opacity-50" style={{ background: C.accent }}>
              인쇄
            </button>
          </div>
          <p className="mt-2.5 text-[12px]" style={{ color: C.ink3 }}>
            누르면 브라우저 인쇄 창이 열려요. PDF로 저장도 거기서 할 수 있어요.
          </p>
        </div>
      </div>
      {printing && (
        <PrintRoot
          doc={{ ...poster, mode, bg }}
          onDone={() => {
            setPrinting(false);
            onClose();
          }}
        />
      )}
    </>
  );
}
