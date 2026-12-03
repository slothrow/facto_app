import { describe, expect, it } from 'vitest';
import { A4, planPrint, type PrintBlockSpec } from './printFit.ts';

const T = (s: string) => Number(s.slice(0, s.indexOf(':'))) * 60 + Number(s.slice(s.indexOf(':') + 1));
const b = (weekday: number, s: string, e: string, itemCount = 0): PrintBlockSpec => ({ weekday, start: T(s), end: T(e), itemCount });

// 학기 가짜 데이터(1:00~11:00): 숙제 블록 90분 3개 등
const semester = [b(1, '13:00', '13:50'), b(1, '14:10', '15:00'), b(1, '15:30', '17:00', 3), b(1, '17:30', '18:00'), b(1, '19:30', '20:20'), b(1, '20:30', '21:30', 2), b(2, '17:20', '18:30', 2), b(3, '17:00', '18:00', 2), b(4, '17:00', '18:00', 2), b(5, '15:30', '16:30', 2)];
const semTravel = [{ start: T('13:50'), end: T('14:10') }, { start: T('15:00'), end: T('15:20') }];
// 방학 가짜 데이터(8:00~22:40): 오전 숙제 + 도서관 + 오후 학원 등
const vacation: PrintBlockSpec[] = [];
for (let d = 1; d <= 5; d++) {
  vacation.push(b(d, '08:00', '08:30'), b(d, '08:40', '10:10', 3), b(d, '10:10', '10:40'), b(d, '11:00', '12:20', 2), b(d, '12:40', '13:20'), b(d, '14:00', '15:30', d === 3 ? 1 : 0), b(d, '16:00', '17:30'), b(d, '17:30', '18:00'), b(d, '18:00', '19:00'), b(d, '19:10', '19:40'), b(d, '20:00', '20:50', 2), b(d, '21:00', '21:20'), b(d, '22:00', '22:30'));
}
const vacTravel: { start: number; end: number }[] = [];
for (let d = 1; d <= 5; d++) vacTravel.push({ start: T('10:40'), end: T('11:00') }, { start: T('12:20'), end: T('12:40') }, { start: T('13:40'), end: T('14:00') }, { start: T('15:30'), end: T('15:50') });

describe('A4 인쇄 나누기', () => {
  it('학기(1:00~11:00) = 1장, 숙제가 다 들어간다', () => {
    const p = planPrint({ range: { start: T('13:00'), end: T('23:00') }, blocks: semester, travel: semTravel, weekendRows: 3, mode: 'auto' });
    expect(p.pages).toHaveLength(1);
    expect(p.overflow).toBe(false);
  });
  it('방학(8:00~22:40) = 2장, 같은 1분당 높이, 블록이 안 잘린다', () => {
    const p = planPrint({ range: { start: T('08:00'), end: T('22:40') }, blocks: vacation, travel: vacTravel, weekendRows: 3, mode: 'auto' });
    expect(p.pages).toHaveLength(2);
    expect(p.crossing).toBe(0);
    const cut = p.pages[1].from;
    for (const x of [...vacation, ...vacTravel]) expect(x.start < cut && cut < x.end).toBe(false);
    expect(p.pages[0].to).toBe(p.pages[1].from);
    expect(p.pages[0].from).toBe(T('08:00'));
    expect(p.pages[1].to).toBe(T('22:40'));
    expect(p.overflow).toBe(false);
    // 쪽마다 같은 ppm으로 그려도 각 쪽이 종이 안에 들어간다
    expect((p.pages[0].to - p.pages[0].from) * p.ppm).toBeLessThan(A4.h);
    expect((p.pages[1].to - p.pages[1].from) * p.ppm).toBeLessThan(A4.h);
  });
  it('방학: 두 장이 비슷하게 찬다(고르게)', () => {
    const p = planPrint({ range: { start: T('08:00'), end: T('22:40') }, blocks: vacation, travel: vacTravel, weekendRows: 3, mode: 'auto' });
    const a = p.pages[0].to - p.pages[0].from;
    const c = p.pages[1].to - p.pages[1].from;
    expect(Math.abs(a - c)).toBeLessThan(a * 0.5);
  });
  it('한 장에 맞추기: 항상 1장(작아질 수 있음)', () => {
    const p = planPrint({ range: { start: T('08:00'), end: T('22:40') }, blocks: vacation, travel: vacTravel, weekendRows: 3, mode: 'fit' });
    expect(p.pages).toHaveLength(1);
  });
  it('숙제가 너무 많아 2장으로도 안 되면 그때만 줄이고 overflow', () => {
    const heavy: PrintBlockSpec[] = [b(1, '08:00', '09:00', 40)];
    const p = planPrint({ range: { start: T('08:00'), end: T('22:40') }, blocks: heavy, weekendRows: 3, mode: 'auto' });
    expect(p.overflow).toBe(true);
  });
});
