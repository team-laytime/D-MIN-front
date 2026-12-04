export default function GanttLegend({ keys, refLabel = '후보 A' }) {
  const L = {
    bar: ['', '접안 ~ 이안'], dem: ['dem', '체선 구간'], wait: ['wait', '정박지 대기 중 체선 시작'], pin: ['pin', '고정한 배'],
    chg: ['chg', `${refLabel}와 부두가 다른 배`], night: ['night', '야간 20~06시'],
  }
  return <div className="pg-legend">{keys.map((k) => <span key={k}><i className={L[k][0]} />{L[k][1]}</span>)}</div>
}
