import { useSyncExternalStore } from "react";
import { registerDemoReset } from "../stores/demoReset.js";
import { onChange, resetMock } from "../api/demurrage.js";
import { DEFAULT_CHOICES } from "../utils/demurrage.js";
// rev: 시연 초기화(화면을 처음으로), tick: 가짜 서버 데이터가 바뀜(「추출 중」 끝 등 — 화면은 조용히 다시 불러온다)
// listStage: 다른 화면(체선료 현황)에서 처리 상태를 눌러 청구 목록을 열 때 미리 거를 상태
const fresh = () => ({
  pick: null,
  choices: {},
  rev: 0,
  tick: 0,
  listStage: '',
  // 메일함 「청구 … 열기 — 선주 회신으로 기록」: { claimId, mailId } — 청구 화면이 회신 기록 칸을 열고 지운다
  reply: null
});
let state = fresh();
const listeners = new Set();
const set = patch => {
  state = {
    ...state,
    ...patch
  };
  listeners.forEach(l => l());
};
const subscribe = l => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useDemurrage = () => useSyncExternalStore(subscribe, () => state);
onChange(() => set({
  tick: state.tick + 1
}));
export const pickClaim = id => set({
  pick: id
});
export const askReply = (claimId, mailId) => set({
  reply: { claimId, mailId }
});
export const clearReply = () => set({
  reply: null
});
export const setListStage = stage => set({
  listStage: stage
});
export const choicesOf = id => state.choices[id] ?? DEFAULT_CHOICES;
export const setChoices = (id, choices) => set({
  choices: {
    ...state.choices,
    [id]: choices
  }
});
// 시연 초기화: 가짜 서버 저장소(고치기 · 저장 시나리오)도 처음으로. rev가 바뀌면 화면이 다시 불러온다.
export function resetDemurrage() {
  const rev = state.rev + 1;
  resetMock();
  set({
    ...fresh(),
    rev
  });
}
registerDemoReset('demurrage', resetDemurrage);
