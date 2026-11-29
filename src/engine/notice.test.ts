import { describe, expect, it } from 'vitest';
import { DEFAULT_NOTICE, LEGACY_DEFAULT_NOTICE, cleanItems, noticeEqual, noticeOf, parseNoticeText, serializeNotice } from './notice.ts';

describe('안내 문구 두 목록', () => {
  it('예전 기본 글은 새 기본 항목(보강 3, 결제 3)으로 옮겨진다', () => {
    const n = parseNoticeText(LEGACY_DEFAULT_NOTICE);
    expect(n).toEqual(DEFAULT_NOTICE);
    expect(n.makeup).toHaveLength(3);
    expect(n.payment).toHaveLength(3);
    // 줄바꿈·공백이 조금 달라도 같은 글로 본다
    expect(parseNoticeText(LEGACY_DEFAULT_NOTICE.replace(/\n {2}/g, '\n'))).toEqual(DEFAULT_NOTICE);
  });

  it('고쳐 쓴 예전 글은 줄마다 한 항목으로 두 목록에 옮긴다(괄호만 있는 줄은 괄호를 벗김)', () => {
    const old = `* 보강 - 결석하면 연락 주세요.\n  (당일 보강 불가)\n  월 1회\n* 결제 - 월말에 안내합니다.\n  감사합니다.`;
    expect(parseNoticeText(old)).toEqual({
      makeup: ['결석하면 연락 주세요.', '당일 보강 불가', '월 1회'],
      payment: ['월말에 안내합니다.', '감사합니다.'],
    });
  });

  it('새 형식은 serialize ↔ parse가 서로 되돌린다', () => {
    const n = { makeup: ['가', '나'], payment: ['다'] };
    expect(serializeNotice(n)).toBe('[보강]\n- 가\n- 나\n\n[결제]\n- 다');
    expect(parseNoticeText(serializeNotice(n))).toEqual(n);
    expect(parseNoticeText(serializeNotice(DEFAULT_NOTICE))).toEqual(DEFAULT_NOTICE);
  });

  it('설정: 새 목록이 있으면 그것을, 없으면 예전 글을 옮겨서 쓴다', () => {
    expect(noticeOf({ notice: { makeup: [' 가 ', ''], payment: ['나'] }, noticeTemplate: 'x' })).toEqual({ makeup: ['가'], payment: ['나'] });
    expect(noticeOf({ noticeTemplate: LEGACY_DEFAULT_NOTICE })).toEqual(DEFAULT_NOTICE);
    expect(noticeOf({})).toEqual(DEFAULT_NOTICE);
  });

  it('빈 항목 정리와 같은지 비교', () => {
    expect(cleanItems({ makeup: [' a ', '', '  '], payment: [] })).toEqual({ makeup: ['a'], payment: [] });
    expect(noticeEqual({ makeup: ['a', ''], payment: [] }, { makeup: ['a'], payment: [] })).toBe(true);
    expect(noticeEqual({ makeup: ['a'], payment: [] }, { makeup: ['b'], payment: [] })).toBe(false);
  });
});
