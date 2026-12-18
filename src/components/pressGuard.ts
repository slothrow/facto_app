// 길게 눌러 창을 연 뒤, 손을 뗄 때 생기는 click이 새 창에 떨어져 창이 닫히거나 버튼이 눌리는 것을 막는다.
// 길게 누름이 실행된 순간부터 손을 뗀 뒤 0.6초까지 "보호 중". 오래 눌러도(0.5초보다 훨씬 길게) 안전하다.
let until = 0;

export const pressGuard = {
  /** 길게 누름 실행(손은 아직 누르고 있음) */
  hold() {
    until = Number.POSITIVE_INFINITY;
  },
  /** 손을 뗌 */
  release() {
    if (until === Number.POSITIVE_INFINITY) until = Date.now() + 600;
  },
  active(now = Date.now()) {
    return now < until;
  },
  reset() {
    until = 0;
  },
};
