import { describe, expect, it } from 'vitest';
import { splitName } from './nameParts.ts';

describe('이름 표시 분리', () => {
  it('"박선우 초3" → 이름 / 구분', () => {
    expect(splitName('박선우 초3')).toEqual({ main: '박선우', sub: '초3' });
  });
  it('구분이 여러 낱말이어도 첫 낱말만 이름', () => {
    expect(splitName('박선우 초3 오빠')).toEqual({ main: '박선우', sub: '초3 오빠' });
  });
  it('공백이 없으면 구분 없음, 앞뒤·겹친 공백은 정리', () => {
    expect(splitName('김도윤')).toEqual({ main: '김도윤', sub: '' });
    expect(splitName('  박선우   7세 ')).toEqual({ main: '박선우', sub: '7세' });
    expect(splitName('')).toEqual({ main: '', sub: '' });
  });
});
