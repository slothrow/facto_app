// [이미지 저장]: 세로 한 장 미리보기 → [폰에 저장] / [공유하기](폰 공유 메뉴, 지원 안 하면 버튼 숨김). 안내 달력 만들기의 변환 코드를 쓴다.
import { useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { BottomSheet, Button } from '../../components/ui.tsx';
import { downloadBlob, renderPng } from '../export/imageExport.ts';
import { ScaledPreview } from '../export/ScaledPreview.tsx';
import { HarinPoster, POSTER_HEIGHT, POSTER_WIDTH } from './HarinPoster.tsx';
import { useHarinScale } from './harinTheme.ts';
import { PrintDialog } from './print/PrintDialog.tsx';

type PosterProps = Omit<React.ComponentProps<typeof HarinPoster>, 'ref' | 'onHeight'>;

/** Jua 글꼴이 다 불러와졌는지 기다린다(이미지에 글꼴이 빠지지 않게) */
async function waitForJua(sample: string) {
  try {
    await document.fonts.load('24px "Jua"', sample || '시간표');
  } catch {
    /* 못 불러와도 Pretendard로 그린다 */
  }
}

export function ImageSheet({ poster, onClose }: { poster: PosterProps; onClose: () => void }) {
  const { showToast } = useAppData();
  const [busy, setBusy] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  // 인쇄는 PC·태블릿(폭 768 이상)에서만. 폰에는 버튼이 없다
  const canPrint = useHarinScale().size !== 'phone';
  // 숨은 숙제가 많으면 1920보다 길어진다(최대 2400, 포스터가 정한 높이로 저장)
  const [height, setHeight] = useState(POSTER_HEIGHT);
  const ref = useRef<HTMLDivElement | null>(null);
  const fileName = `${poster.name.replace(/[\\/:*?"<>|\s]+/g, '_')}.png`;

  /** 지금 화면 그대로 PNG 만들기 */
  const makePng = async () => {
    if (!ref.current) throw new Error('미리보기가 아직 없어요');
    await waitForJua(ref.current.innerText);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return renderPng(ref.current, POSTER_WIDTH, ref.current.offsetHeight || height);
  };
  const run = async (kind: 'save' | 'share') => {
    setBusy(true);
    try {
      const blob = await makePng();
      if (kind === 'save') {
        downloadBlob(blob, fileName);
        showToast('이미지를 저장했어요');
      } else {
        // 폰의 공유 메뉴(문자·메신저 등 앱 고르기)
        await navigator.share({ files: [new File([blob], fileName, { type: 'image/png' })], title: poster.name });
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) showToast(`이미지를 만들지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([new Blob()], 'a.png', { type: 'image/png' })] });

  return (
    <BottomSheet title="이미지 저장" onClose={onClose}>
      <div className="space-y-3">
        <div className="mx-auto w-3/5">
          <ScaledPreview width={POSTER_WIDTH} height={height}>
            <HarinPoster ref={ref} {...poster} onHeight={setHeight} />
          </ScaledPreview>
        </div>
        <div className={`grid gap-2 ${[true, canShare, canPrint].filter(Boolean).length === 3 ? 'grid-cols-3' : [true, canShare, canPrint].filter(Boolean).length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <Button className="w-full" onClick={() => void run('save')} disabled={busy}>
            {busy ? '만드는 중…' : '폰에 저장'}
          </Button>
          {canPrint && (
            <Button className="w-full" onClick={() => setPrintOpen(true)} disabled={busy}>
              인쇄
            </Button>
          )}
          {canShare && (
            <Button variant="primary" className="w-full !bg-[#E0607E]" onClick={() => void run('share')} disabled={busy}>
              공유하기
            </Button>
          )}
        </div>
      </div>
      {printOpen && <PrintDialog poster={poster} onClose={() => setPrintOpen(false)} />}
    </BottomSheet>
  );
}
