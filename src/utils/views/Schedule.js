import { ws } from "../../stores/workspace.js";
import { NOW, fmt, dayStart } from "../time.js";
import { PIER_TEAMS } from "../teams.js";
const myPier = () => ws.account?.pierCodes?.[0] ?? '3';
const PIER_ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', 'BUOY', 'GAS'];
const pierRank = p => p === myPier() ? -1 : PIER_ORDER.indexOf(p) === -1 ? 99 : PIER_ORDER.indexOf(p);
const pierShort = p => p === 'BUOY' ? '부이' : p === 'GAS' ? '가스' : `${p}부두`;
const byBerth = (a, b) => a.localeCompare(b, 'en', {
  numeric: true
});
const phase = p => p.etu <= NOW ? 'done' : p.etb <= NOW ? 'on' : 'next';
const PHASE = {
  on: ['live', '접안 중'],
  next: ['idle', '예정'],
  done: ['idle', '완료']
};
const dayOf = m => fmt(dayStart(m)).split(' ')[0];
const teamOfPier = p => PIER_TEAMS[p];
export { myPier };
export { PIER_ORDER };
export { pierRank };
export { pierShort };
export { byBerth };
export { phase };
export { PHASE };
export { dayOf };
export { teamOfPier };
