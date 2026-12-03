// [이미지 저장]: 세로 한 장 미리보기 → 저장. 안내 달력 만들기의 변환 코드를 쓴다.
import { useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { BottomSheet, Button } from '../../components/ui.tsx';
import { downloadBlob, renderPng } from '../export/imageExport.ts';
import { ScaledPreview } from '../export/ScaledPreview.tsx';
import { HarinPoster, POSTER_HEIGHT, POSTER_WIDTH } from './HarinPoster.tsx';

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
  // 숨은 숙제가 많으면 1920보다 길어진다(최대 2400, 포스터가 정한 높이로 저장)
  const [height, setHeight] = useState(POSTER_HEIGHT);
  const ref = useRef<HTMLDivElement | null>(null);
  const fileName = `${poster.name.replace(/[\\/:*?"<>|\s]+/g, '_')}.png`;

  const save = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      await waitForJua(ref.current.innerText);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const h = ref.current.offsetHeight || height;
      const blob = await renderPng(ref.current, POSTER_WIDTH, h);
      downloadBlob(blob, fileName);
      showToast('이미지를 저장했어요');
    } catch (e) {
      showToast(`이미지를 만들지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet title="이미지 저장" onClose={onClose}>
      <div className="space-y-3">
        <div className="mx-auto w-3/5">
          <ScaledPreview width={POSTER_WIDTH} height={height}>
            <HarinPoster ref={ref} {...poster} onHeight={setHeight} />
          </ScaledPreview>
        </div>
        <Button variant="primary" className="w-full !bg-[#E0607E]" onClick={() => void save()} disabled={busy}>
          {busy ? '만드는 중…' : '이미지 저장'}
        </Button>
      </div>
    </BottomSheet>
  );
}
