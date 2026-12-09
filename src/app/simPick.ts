// 반편성에서 지금 보고 있는 시안(이번 접속 동안만 기억). 처음 열면 마지막으로 고친 시안이 뜬다. PROMPTS_26 P1
let picked: string | null = null;
export const pickedDraft = () => picked;
export const pickDraft = (id: string | null) => {
  picked = id;
};
