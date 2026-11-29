// 안내 달력의 하단 안내 문구(SPEC 9장, 9단계 변경): "보강 항목들 / 결제 항목들" 두 목록.
// 예전에는 `* 보강 - …` 형식의 글 하나(noticeTemplate)였다. 예전 글은 parseNoticeText가 두 목록으로 옮긴다.

export interface NoticeItems {
  /** 🔁 보강 안내 항목들 */
  makeup: string[];
  /** 💳 결제 안내 항목들 */
  payment: string[];
}

/** 기본 문구: 확정 시안(docs/design/notice_mockups_v5.html)의 짧은 문구 */
export const DEFAULT_NOTICE: NoticeItems = {
  makeup: ['같은 진도 수업이 있으면 그 시간에 참여', '없으면 토요 보강데이(30분) 예약', '당일 결석 보강 불가 · 월 1회'],
  payment: ['랠리즈 앱으로 월말 일괄 발송', '수원페이·카카오페이 등록 가능', '매월 첫 주까지 납부 부탁드려요'],
};

/** 9단계 처음 코드에 들어 있던 긴 기본 문구(시안 확정 전 버전). 이 문구 그대로면 새 짧은 문구로 옮긴다 */
export const PREVIOUS_DEFAULT_NOTICE: NoticeItems = {
  makeup: [
    '결석 시 같은 주차 진도 수업이 있으면 그 시간에 참여할 수 있어요.',
    '그 외에는 토요 보강데이(30분)로 진행되며, 선생님과 상담 후 예약해 주세요.',
    '당일 결석은 보강이 어렵고, 보강은 월 1회로 제한됩니다.',
  ],
  payment: ['랠리즈 앱으로 월말에 일괄 발송됩니다.', '수원페이·카카오페이로 등록할 수 있어요.', '매월 수업 첫 주까지 교육비를 마감합니다.'],
};

const freshDefault = (): NoticeItems => ({ makeup: [...DEFAULT_NOTICE.makeup], payment: [...DEFAULT_NOTICE.payment] });

/** 예전 기본 글(8단계까지). 이 글 그대로면 새 기본 항목으로 바꾼다 */
export const LEGACY_DEFAULT_NOTICE = `* 보강 - 결석 시 주차 진도가 같은 수업이 있을 경우 해당 타임에 참여 가능합니다.
  (망포꿈수학은 4인 소수정예 수업을 유지하며, 해당 보강 친구가 있을 경우 5인까지 진행됩니다.)
  그 외의 경우 토요 보강데이(30분)로 진행되며 선생님과 상담 후 예약해 주세요.
  (당일 결석 보강 불가 / 보강은 월 1회로 제한됩니다)
* 결제 - 랠리즈 앱을 통해 월말 일괄 발송됩니다. (수원페이, 랠리즈앱 카카오페이로 등록 가능 /
  매월 수업 첫 주까지 교육비를 마감하고 있습니다.) 항상 협조해 주시는 학부모님께 감사드립니다.`;

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** 빈 항목을 지우고 앞뒤 공백을 다듬는다 */
export const cleanItems = (n: NoticeItems): NoticeItems => ({
  makeup: n.makeup.map((s) => s.trim()).filter(Boolean),
  payment: n.payment.map((s) => s.trim()).filter(Boolean),
});

export const noticeEqual = (a: NoticeItems, b: NoticeItems) => JSON.stringify(cleanItems(a)) === JSON.stringify(cleanItems(b));

/** 저장·기록용 글: "[보강]" 줄 아래 "- 항목" 줄들, 빈 줄, "[결제]" … */
export function serializeNotice(n: NoticeItems): string {
  const c = cleanItems(n);
  return `[보강]\n${c.makeup.map((s) => `- ${s}`).join('\n')}\n\n[결제]\n${c.payment.map((s) => `- ${s}`).join('\n')}`;
}

const isMakeupHead = (line: string) => /^\*?\s*(\[)?보강(\])?\s*(-|:)?/.test(line.trim());
const isPaymentHead = (line: string) => /^\*?\s*(\[)?결제(\])?\s*(-|:)?/.test(line.trim());

/**
 * 글 → 두 목록. 새 형식("[보강]/[결제]")과 예전 형식("* 보강 - …", "* 결제 - …")을 모두 읽는다.
 * 예전 기본 글 그대로면 새 기본 항목. 예전 글은 줄마다 한 항목으로 옮기고, 괄호만 있는 줄은 괄호를 벗긴다.
 */
export function parseNoticeText(text: string): NoticeItems {
  if (squash(text) === squash(LEGACY_DEFAULT_NOTICE)) return freshDefault();
  const out: NoticeItems = { makeup: [], payment: [] };
  let section: keyof NoticeItems | null = null;
  const push = (line: string) => {
    let t = line.trim().replace(/^-\s*/, '').trim();
    if (/^\(.*\)$/.test(t)) t = t.slice(1, -1).trim();
    if (t && section) out[section].push(t);
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (isMakeupHead(line)) {
      section = 'makeup';
      push(line.replace(/^\*?\s*(\[)?보강(\])?\s*(-|:)?\s*/, ''));
    } else if (isPaymentHead(line)) {
      section = 'payment';
      push(line.replace(/^\*?\s*(\[)?결제(\])?\s*(-|:)?\s*/, ''));
    } else {
      // 머리글 없이 시작한 글은 보강 안내로 본다
      if (!section) section = 'makeup';
      push(line);
    }
  }
  // 예전 긴 기본 문구를 고치지 않고 그대로 두었다면 새 짧은 기본 문구로
  if (noticeEqual(out, PREVIOUS_DEFAULT_NOTICE)) return freshDefault();
  return out;
}

/**
 * 설정에서 지금 쓸 안내 문구: 새 목록이 있으면 그것, 없으면 예전 글을 옮겨서.
 * 예전 기본 문구(8단계 이전 글, 시안 확정 전 긴 문구) 그대로면 새 짧은 기본 문구로 바꿔 쓴다. 직접 고친 문구는 그대로 둔다.
 */
export function noticeOf(settings: { notice?: NoticeItems; noticeTemplate?: string }): NoticeItems {
  if (settings.notice) {
    const c = cleanItems(settings.notice);
    return noticeEqual(c, PREVIOUS_DEFAULT_NOTICE) ? freshDefault() : c;
  }
  return settings.noticeTemplate ? parseNoticeText(settings.noticeTemplate) : freshDefault();
}
