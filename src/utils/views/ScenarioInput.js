import { fmtFull, fmt } from "../time.js";
import { contractSourceFields } from "../contract.js";
const WIND_LIMIT = 14;
const berthsText = (b, byId) => b.berths ? b.berths.map(id => byId[id]?.code ?? id).join(', ') : '전 부두';
/** 상세와 비교가 같은 칸을 쓴다. 묶음(제원, 화물, 입항, 계약 조건)마다 [이름, 값, 덧말] */
function vesselGroups(v, rawOf, etaOf) {
  const raw = rawOf(v) ?? {};
  const eta0 = etaOf(v);
  return [{
    title: '제원',
    rows: [['선종', v.cls ?? '-'], ['DWT', v.dwt != null ? `${v.dwt.toLocaleString()} t` : '-'], ['GRT', v.grt != null ? `${v.grt.toLocaleString()} t` : '-'], ['흘수', v.draft != null ? `${v.draft} m` : '-'], ['LOA', v.loa != null ? `${v.loa} m` : '-'], ['호출부호', v.callSign]]
  }, {
    title: '화물',
    rows: [['제품', v.product], ['입출', v.dir], ['물량', `${v.ton.toLocaleString()} t`]]
  }, {
    title: '입항',
    rows: [['ETA', v.eta != null ? fmtFull(v.eta) : '-', eta0 != null && v.eta !== eta0 ? `원래 ${fmtFull(eta0)}` : null]]
  }, {
    title: '계약 조건',
    lock: true,
    rows: [['값 출처', v.contract.source ? `계약 ${v.contract.source.label}` : '데이터셋', v.contract.source ? `${contractSourceFields(v.contract.source)} 반영` : null], ['허용 시간', `${v.contract.laytimeH} h`], ['일 체선료', `$${v.contract.rateUsd.toLocaleString()}`], ['LayCan', v.laycan ? `${fmt(v.laycan.from)} ~ ${fmt(v.laycan.to)}` : '없음'], ['NOR 뒤 개시', raw.notice_hours != null ? `${raw.notice_hours} h` : '6 h (기본)'], ['기상 공제', raw.weather_deduct_pct != null ? `${raw.weather_deduct_pct}%` : '50% (기본)'], ['CFR', v.contract.cfr ? 'CFR' : '아님']]
  }];
}
export { WIND_LIMIT };
export { berthsText };
export { vesselGroups };
