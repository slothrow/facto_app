import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pressGuard } from './pressGuard.ts';
import { createLongPress } from './useLongPress.ts';

const touch = (x: number, y: number) => ({ touches: [{ clientX: x, clientY: y }] }) as never;
const click = () => {
  const e = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
  return e;
};

describe('길게 누른 뒤 창 보호', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pressGuard.reset();
  });
  afterEach(() => vi.useRealTimers());

  it('오래(2초) 눌러도 손을 떼기 전까지, 뗀 뒤 0.6초까지 보호하고 그 뒤엔 푼다', () => {
    const p = createLongPress(() => undefined, 500, () => undefined);
    p.onTouchStart(touch(1, 1));
    vi.advanceTimersByTime(2000);
    expect(pressGuard.active()).toBe(true);
    p.onTouchEnd();
    vi.advanceTimersByTime(500);
    expect(pressGuard.active()).toBe(true);
    vi.advanceTimersByTime(200);
    expect(pressGuard.active()).toBe(false);
  });

  it('짧게 누르면 보호하지 않는다', () => {
    const p = createLongPress(() => undefined, 500, () => undefined);
    p.onTouchStart(touch(1, 1));
    vi.advanceTimersByTime(100);
    p.onTouchEnd();
    expect(pressGuard.active()).toBe(false);
  });
});

describe('길게 누르기(L1)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('손가락으로 0.6초 누르면 실행되고, 뒤따르는 click은 막는다', () => {
    const onLong = vi.fn();
    const vib = vi.fn();
    const p = createLongPress(onLong, 500, vib);
    p.onTouchStart(touch(10, 10));
    vi.advanceTimersByTime(600);
    expect(onLong).toHaveBeenCalledTimes(1);
    expect(vib).toHaveBeenCalledTimes(1);
    p.onTouchEnd();
    const c = click();
    p.onClickCapture(c);
    expect(c.preventDefault).toHaveBeenCalled();
    expect(c.stopPropagation).toHaveBeenCalled();
    // 그 다음 click은 막지 않는다
    const c2 = click();
    p.onClickCapture(c2);
    expect(c2.stopPropagation).not.toHaveBeenCalled();
  });

  it('0.1초 만에 떼면 실행되지 않고 click도 그대로 지나간다(짧게 누름)', () => {
    const onLong = vi.fn();
    const p = createLongPress(onLong, 500, () => undefined);
    p.onTouchStart(touch(10, 10));
    vi.advanceTimersByTime(100);
    p.onTouchEnd();
    vi.advanceTimersByTime(1000);
    expect(onLong).not.toHaveBeenCalled();
    const c = click();
    p.onClickCapture(c);
    expect(c.stopPropagation).not.toHaveBeenCalled();
  });

  it('10px 넘게 움직이면 취소(스크롤), 10px 이하는 그대로 센다', () => {
    const onLong = vi.fn();
    const p = createLongPress(onLong, 500, () => undefined);
    p.onTouchStart(touch(10, 10));
    p.onTouchMove(touch(10, 25));
    vi.advanceTimersByTime(600);
    expect(onLong).not.toHaveBeenCalled();
    p.onTouchStart(touch(10, 10));
    p.onTouchMove(touch(14, 14));
    vi.advanceTimersByTime(600);
    expect(onLong).toHaveBeenCalledTimes(1);
  });

  it('손가락이 두 개면 취소, 마우스는 0.5초 누르기·오른쪽 클릭으로 열린다. 한 번 누름에 한 번만 실행', () => {
    const onLong = vi.fn();
    const p = createLongPress(onLong, 500, () => undefined);
    p.onTouchStart({ touches: [{ clientX: 0, clientY: 0 }, { clientX: 5, clientY: 5 }] } as never);
    vi.advanceTimersByTime(600);
    expect(onLong).not.toHaveBeenCalled();
    p.onPointerDown({ pointerType: 'mouse', button: 0, clientX: 0, clientY: 0 });
    vi.advanceTimersByTime(600);
    expect(onLong).toHaveBeenCalledTimes(1);
    // 폰에서 길게 눌러 뜬 글자 선택 메뉴(contextmenu)가 또 와도 두 번 실행하지 않는다
    const e = { preventDefault: vi.fn() };
    p.onContextMenu(e);
    expect(e.preventDefault).toHaveBeenCalled();
    expect(onLong).toHaveBeenCalledTimes(1);
  });

  it('안드로이드: 누르는 중 pointercancel → pointerleave가 와도 터치 타이머는 살아 있다', () => {
    const onLong = vi.fn();
    const p = createLongPress(onLong, 500, () => undefined);
    p.onPointerDown({ pointerType: 'touch', button: 0, clientX: 0, clientY: 0 });
    p.onTouchStart(touch(10, 10));
    p.onPointerCancel({ pointerType: 'touch' });
    p.onPointerLeave({ pointerType: 'touch' });
    vi.advanceTimersByTime(600);
    expect(onLong).toHaveBeenCalledTimes(1);
  });

  it('터치로 생긴 pointer 이벤트는 세지 않는다(touch가 센다)', () => {
    const onLong = vi.fn();
    const p = createLongPress(onLong, 500, () => undefined);
    p.onPointerDown({ pointerType: 'touch', button: 0, clientX: 0, clientY: 0 });
    vi.advanceTimersByTime(600);
    expect(onLong).not.toHaveBeenCalled();
  });
});
