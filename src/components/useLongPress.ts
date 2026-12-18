// 길게 누르기(0.5초). 손가락·마우스가 10px 넘게 움직이면 취소. PC는 오른쪽 클릭으로도 열린다.
// 폰(안드로이드 크롬)은 누르는 동안 브라우저가 스크롤·글자 선택으로 가져가 pointercancel이 나므로
// 폰은 pointer가 아니라 touch 이벤트로 센다(30단계 L1, 27단계 반 끌기와 같은 이유).
// 길게 누름이 실행되면 뒤따르는 click은 막는다(짧게 누름 메뉴가 같이 열리지 않게).
import { useRef, type MouseEvent, type PointerEvent, type TouchEvent } from 'react';
import { pressGuard } from './pressGuard.ts';

export const LONG_PRESS_MS = 500;
export const LONG_PRESS_SLOP = 10;

interface Pt {
  clientX: number;
  clientY: number;
}

/** 이벤트와 분리한 순수 상태기계(테스트하기 쉽게). onLong은 매번 최신 것을 부른다 */
export function createLongPress(getOnLong: () => void, ms = LONG_PRESS_MS, vibrate: () => void = () => navigator.vibrate?.(10)) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let start: Pt | null = null;
  let fired = false;

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    start = null;
  };
  const fire = () => {
    if (fired) return;
    fired = true;
    cancel();
    pressGuard.hold();
    vibrate();
    getOnLong();
  };
  const begin = (p: Pt) => {
    cancel();
    fired = false;
    start = { clientX: p.clientX, clientY: p.clientY };
    timer = setTimeout(fire, ms);
  };
  const move = (p: Pt) => {
    if (start && Math.hypot(p.clientX - start.clientX, p.clientY - start.clientY) > LONG_PRESS_SLOP) cancel();
  };

  return {
    onTouchStart: (e: Pick<TouchEvent, 'touches'>) => {
      if (e.touches.length !== 1) return cancel();
      begin(e.touches[0]);
    },
    onTouchMove: (e: Pick<TouchEvent, 'touches'>) => {
      if (e.touches[0]) move(e.touches[0]);
    },
    onTouchEnd: () => {
      cancel();
      pressGuard.release();
    },
    onTouchCancel: () => {
      cancel();
      pressGuard.release();
    },
    // 마우스만(터치는 위 touch 이벤트가 센다)
    onPointerDown: (e: Pick<PointerEvent, 'pointerType' | 'button' | 'clientX' | 'clientY'>) => {
      if (e.pointerType === 'mouse' && e.button === 0) begin(e);
    },
    onPointerMove: (e: Pick<PointerEvent, 'pointerType' | 'clientX' | 'clientY'>) => {
      if (e.pointerType === 'mouse') move(e);
    },
    // 터치의 pointerup·pointerleave·pointercancel은 무시한다: 안드로이드는 누르는 중에 pointercancel → pointerleave가 와서 타이머를 지워 버린다
    onPointerUp: (e: Pick<PointerEvent, 'pointerType'>) => {
      if (e.pointerType === 'mouse') {
        cancel();
        pressGuard.release();
      }
    },
    onPointerLeave: (e: Pick<PointerEvent, 'pointerType'>) => {
      if (e.pointerType === 'mouse') cancel();
    },
    onPointerCancel: (e: Pick<PointerEvent, 'pointerType'>) => {
      if (e.pointerType === 'mouse') cancel();
    },
    // 오른쪽 클릭, 폰에서 길게 눌렀을 때 뜨는 글자 선택 메뉴: 메뉴는 막고 길게 누름으로 처리
    onContextMenu: (e: Pick<MouseEvent, 'preventDefault'>) => {
      e.preventDefault();
      fire();
    },
    /** 길게 누름이 실행됐으면 뒤따르는 click을 막는다 */
    onClickCapture: (e: Pick<MouseEvent, 'preventDefault' | 'stopPropagation'>) => {
      if (!fired) return;
      fired = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}

export function useLongPress(onLong: () => void, ms = LONG_PRESS_MS) {
  const latest = useRef(onLong);
  latest.current = onLong;
  const ctl = useRef<ReturnType<typeof createLongPress> | null>(null);
  if (!ctl.current) ctl.current = createLongPress(() => latest.current(), ms);
  return ctl.current;
}
