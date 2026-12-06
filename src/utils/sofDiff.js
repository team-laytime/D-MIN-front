import { SOF_EVENTS } from "./sof.js";

// 선주 SOF와 우리 SOF 맞대기(CLAIM-21) 표시용. utils/sof.js는 작업자 입력 브랜치와 같은 파일이라 따로 둔다.
/** 분 차이 → +30분 · -1시간 5분 */
export function diffText(min) {
  if (min == null) return '—';
  if (min === 0) return '같음';
  const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60;
  return `${min > 0 ? '+' : '-'}${h ? `${h}시간` : ''}${h && m ? ' ' : ''}${m ? `${m}분` : ''}`;
}

/** 선주 SOF에는 우리가 받지 않는 사건(검역 통과 · 양묘)도 있다 */
export const EVENT_LABELS = { ...SOF_EVENTS, free_pratique: '검역 통과(Free pratique)', anchor_aweigh: '양묘(Anchor aweigh)' };
