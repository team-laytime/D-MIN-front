import { GROUPS, rowsFor, tankLines, demLines, riskRows } from "../mailGroups.js";
import { fmt } from "../time.js";
const SHIP_MAX = 6;
const MARK = /\[\[(표|간트|입출항|탱크|체선):(\w+)\]\]/g;
const groupOf = gid => GROUPS.find(x => x.id === gid);
const rowsOf = (plan, gid) => rowsFor(plan, groupOf(gid));
const tons = n => n === null || n === undefined ? '-' : `${Math.round(n).toLocaleString()} t`;
function plainBody(text, plan) {
  return text.replace(MARK, (m, kind, gid) => {
    const g = groupOf(gid);
    if (kind === '간트') return '(현재부터 24시간 선석별 작업 간트 그림)';
    if (kind === '탱크') return tankLines(plan, g?.tank).join('\n');
    if (kind === '체선') return demLines(plan).join('\n');
    const risk = riskRows(plan, g);
    if (!risk.length) return '- 앞으로 24시간 안에 주의할 선박 없음';
    return risk.map(({
      p,
      why
    }) => `- ${p.name} (${p.berth}) 접안 ${fmt(p.etb)} → 이안 ${fmt(p.etu)}: ${why.join(', ')}`).join('\n');
  });
}
export { SHIP_MAX };
export { MARK };
export { groupOf };
export { rowsOf };
export { tons };
export { plainBody };
