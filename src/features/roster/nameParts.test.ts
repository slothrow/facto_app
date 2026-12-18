import { describe, expect, it } from 'vitest';
import { COUNT_LINE_PX, countClashes, notesExtraPx, noteLines, noteWrap, splitName } from './nameParts.ts';

describe('이름 뒤 글자 규칙(B3)', () => {
  it('학년만: 이름 옆 작은 글자', () => {
    expect(splitName('박선우 초3')).toEqual({ main: '박선우', grade: '초3', note: '' });
    expect(splitName('박선우 7세')).toEqual({ main: '박선우', grade: '7세', note: '' });
  });
  it('설명만: 이름 아래 줄', () => {
    expect(splitName('안이서 금만 가능')).toEqual({ main: '안이서', grade: '', note: '금만 가능' });
    expect(splitName('이지호 라퍼스트#다른학원')).toEqual({ main: '이지호', grade: '', note: '라퍼스트#다른학원' });
  });
  it('둘 다', () => {
    expect(splitName('이도현 초3 금만 가능')).toEqual({ main: '이도현', grade: '초3', note: '금만 가능' });
  });
  it('띄어쓰기 없음·공백 정리·초7은 설명', () => {
    expect(splitName('김도윤')).toEqual({ main: '김도윤', grade: '', note: '' });
    expect(splitName('  박선우   7세 ')).toEqual({ main: '박선우', grade: '7세', note: '' });
    expect(splitName('이도현 초7')).toEqual({ main: '이도현', grade: '', note: '초7' });
    expect(splitName('')).toEqual({ main: '', grade: '', note: '' });
  });
  it('메모 높이', () => {
    expect(noteLines('')).toBe(0);
    expect(noteLines('금만 가능')).toBe(1);
    expect(noteLines('라퍼스트#다른학원')).toBe(2);
    expect(notesExtraPx(['김도윤', '안이서 금만 가능'])).toBe(15);
  });
});

describe('메모 줄바꿈은 낱말 단위(K6)', () => {
  it('띄어쓰기에서 줄을 바꾸고, 낱말이 안 들어가면 통째로 다음 줄', () => {
    // "금·토만 가능": "금·토만"(4) 다음 "가능"(2)은 한 줄에 안 들어가 다음 줄로 → 글자 중간에서 안 끊긴다
    expect(noteWrap('금·토만 가능')).toEqual({ lines: 2, lastWidth: 2 });
    expect(noteWrap('금만 가능')).toMatchObject({ lines: 1 });
    expect(noteWrap('월 수 금 가능')).toMatchObject({ lines: 2 });
  });
  it('한 줄보다 긴 낱말만 글자 중간에서 자른다', () => {
    expect(noteWrap('라퍼스트#다른학원')).toMatchObject({ lines: 2 });
    expect(noteWrap('가나다라마바사아자차')).toMatchObject({ lines: 2 });
  });
});

describe('인원 줄(K2): 마지막 이름 오른쪽이 모자라면 한 줄 더', () => {
  it('짧은 이름이면 같은 줄에 붙이고, 학년·메모가 붙으면 겹치므로 13px 더', () => {
    expect(COUNT_LINE_PX).toBe(13);
    expect(countClashes([])).toBe(false);
    expect(countClashes([{ text: '김팩토' }])).toBe(false);
    expect(countClashes([{ text: '김팩토 초1' }])).toBe(true);
    expect(countClashes([{ text: '김팩토 금·토만 가능' }])).toBe(false);
    expect(countClashes([{ text: '이팩토 라퍼스트#다른학원' }])).toBe(true);
    expect(countClashes([{ text: '박팩토 7세', upcoming: true }])).toBe(true);
  });
});
