import { get, post } from './client.js';
import { sofPath } from '../utils/sof.js';

/** SOF-01. 입항 건 하나의 우리 SOF(지금 줄 · 옛 줄 · 자동 제안 · 계획 예시) */
export const getSof = call => get(sofPath(call));
/** SOF-02. 줄 넣기 · 고치기(supersedesId + changeReason) · 지우기(removed). 넣은 뒤의 SOF를 준다 */
export const addSofEntry = (call, body) => post(`${sofPath(call)}/entries`, body);
/** 확정 계획에서 빠진 지난 입항 건(작업자는 담당 부두만). 최근 출항 순 */
export const getPastSofCalls = () => get('/sof/past-calls');
