import { fmt } from "./time.js";

/** 요청을 받은 시각 최신순으로(메일함 · 계획 조건 목록과 같은 순서). scen.incidents는 오래된 순이다 */
export const newestFirst = incs => [...incs].sort((a, b) => b.at - a.at);

/** 메일의 change를 한 줄로 */
export function changeText(scen, inc) {
  const c = inc.change;
  if (!c) return '-';
  const vname = vid => scen.vessels.find(v => v.id === vid)?.name ?? vid;
  const bname = id => scen.berths.find(b => b.id === id)?.name ?? id;
  if (c.type === 'eta') return `${vname(c.vid)} ETA ${fmt(c.from)} → ${fmt(c.to)}`;
  if (c.type === 'block') return `${c.block.berths.length > 3 ? `${c.block.berths.length}개 선석` : c.block.berths.map(bname).join(', ')} 사용 불가 ${fmt(c.block.start)} ~ ${fmt(c.block.end)} (${c.block.kind === 'WEATHER' ? '접안 금지' : '설비'})`;
  if (c.type === 'fix') return `${vname(c.vid)} ${bname(c.bid)} ${fmt(c.etb)} 접안 고정`;
  if (c.type === 'param') return `${c.label} ${c.to}${c.unit}`;
  return '-';
}

