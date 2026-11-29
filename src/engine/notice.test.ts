import { describe, expect, it } from 'vitest';
import { DEFAULT_NOTICE, LEGACY_DEFAULT_NOTICE, PREVIOUS_DEFAULT_NOTICE, cleanItems, noticeEqual, noticeOf, parseNoticeText, serializeNotice } from './notice.ts';

describe('안내 문구 두 목록', () => {
  it('기본 문구는 시안의 짧은 문구다', () => {
    expect(DEFAULT_NOTICE).toEqual({
      makeup: ['같은 진도 수업이 있으면 그 시간에 참여', '없으면 토요 보강데이(30분) 예약', '당일 결석 보강 불가 · 월 1회'],
      payment: ['랠리즈 앱으로 월말 일괄 발송', '수원페이·카카오페이 등록 가능', '매월 첫 주까지 납부 부탁드려요'],
    });
  });

  it('시안 확정 전 긴 기본 문구(코드·저장값)도 고치지 않았다면 새 짧은 문구로 옮겨진다', () => {
    expect(parseNoticeText(serializeNotice(PREVIOUS_DEFAULT_NOTICE))).toEqual(DEFAULT_NOTICE);
    expect(noticeOf({ notice: PREVIOUS_DEFAULT_NOTICE })).toEqual(DEFAULT_NOTICE);
    expect(noticeOf({ noticeTemplate: serializeNotice(PREVIOUS_DEFAULT_NOTICE) })).toEqual(DEFAULT_NOTICE);
  });

  it('원장님이 직접 고친 문구는 건드리지 않는다(긴 기본 문구를 조금이라도 고친 경우 포함)', () => {
    const edited = { makeup: [...PREVIOUS_DEFAULT_NOTICE.makeup.slice(0, 2), '당일 결석은 보강이 안 됩니다.'], payment: PREVIOUS_DEFAULT_NOTICE.payment };
    expect(noticeOf({ notice: edited })).toEqual(edited);
    expect(noticeOf({ notice: { makeup: ['내 문구'], payment: [] } })).toEqual({ makeup: ['내 문구'], payment: [] });
    expect(parseNoticeText('* 보강 - 내가 쓴 글\n* 결제 - 월말')).toEqual({ makeup: ['내가 쓴 글'], payment: ['월말'] });
  });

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
