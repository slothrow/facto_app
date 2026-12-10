import { describe, expect, it } from 'vitest';
import { notesExtraPx, noteLines, splitName } from './nameParts.ts';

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
    expect(notesExtraPx(['김도윤', '안이서 금만 가능'])).toBe(14);
  });
});
