// 길게 누르기(0.5초). 손가락이 움직이면 취소. PC는 오른쪽 클릭으로도 열린다.
import { useRef, type MouseEvent, type PointerEvent } from 'react';

export function useLongPress(onLong: () => void, ms = 500) {
  const t = useRef<{ id: number; x: number; y: number } | null>(null);
  const cancel = () => {
    if (t.current) window.clearTimeout(t.current.id);
    t.current = null;
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      cancel();
      t.current = { x: e.clientX, y: e.clientY, id: window.setTimeout(onLong, ms) };
    },
    onPointerMove: (e: PointerEvent) => {
      if (t.current && Math.hypot(e.clientX - t.current.x, e.clientY - t.current.y) > 10) cancel();
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      cancel();
      onLong();
    },
  };
}
