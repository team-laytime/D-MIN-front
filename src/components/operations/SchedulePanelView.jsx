import ownedStyles from "./operations.module.css";
import { Button, Icon } from "@blueprintjs/core";
import { fmt, fmtDur } from "../../utils/time.js";
import { tabLabel, H72, GROUPS } from "../../utils/views/SchedulePanel.js";
import Group from "./Group.jsx";
import Bar from "./Bar.jsx";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function SchedulePanelView({
  bById,
  berthSel,
  berthStatus,
  current,
  fixed,
  g0,
  go,
  groupOf,
  inWindow,
  onClose,
  onOpenVessel,
  onPickBerth,
  onPickPier,
  open,
  phaseOf,
  pier,
  pierBusy,
  pierKey,
  piers,
  plan,
  rows,
  setTab,
  t,
  tab,
  team,
  vById
}) {
  const cx = useCssClassNames([ownedStyles]);
  return <aside className={cx(`sp ${open ? 'open' : ''}`)} aria-hidden={!open} inert={!open}>
      <div className={cx("sp-inner")}>
        <header className={cx("sp-head")}>
          <Button variant="minimal" size="small" icon="drawer-right-filled" aria-label="패널 닫기" title="패널 닫기 ( ] )" onClick={onClose} />
          <h2>스케줄 현황</h2>
          <span className={cx(`sp-badge ${fixed ? 'ok' : ''}`)}>{fixed ? `${current.status}, ${current.label}` : `확정 전, ${plan.label} 예상`}</span>
          <span className={cx("sp-time num")}>{fmt(t)}</span>
        </header>
        <nav className={cx("sp-tabs")} aria-label="부두 거르기">
          <button type="button" className={cx(tab === 'all' ? 'on' : '')} onClick={() => setTab('all')}>전체</button>
          {piers.map(p => <button type="button" key={p.id} className={cx(tab === p.id ? 'on' : '')} onClick={() => onPickPier(p.id)} title={`${p.name}, 선석 ${p.berths.length}개`}>
              <i className={cx(`home-dot st-${pierKey(p)}`)} />{tabLabel(p.id)}
            </button>)}
        </nav>

        <div className={cx("sp-body")}>
          {pier && <div className={cx("sp-berths")}>
              <div className={cx("sp-berths-head")}><b>{pier.name}</b><span className={cx("small muted")}>선석 {pier.berths.length}개, 작업 중 <b className={cx("num")}>{pierBusy(pier)}</b></span></div>
              {team && <div className={cx("sp-meta")}>
                <span><Icon icon="people" size={11} />{team.team} (가상)</span>
                <span><Icon icon="person" size={11} />{team.lead}</span>
                <span><Icon icon="phone" size={11} /><span className={cx("num")}>{team.tel}</span> (가상)</span>
              </div>}
              {pier.berths.map(b => {
            const st = berthStatus(b);
            const occ = st.occupant;
            return <button type="button" key={b.id} className={cx(`sp-brow ${berthSel === b.id ? 'sel' : ''}`)} onClick={() => onPickBerth(berthSel === b.id ? null : b.id)} aria-pressed={berthSel === b.id}>
                    <span className={cx("sp-brow-code")}>{b.code}</span>
                    <span>{occ ? <>{occ.v?.name ?? occ.p.vid} <b className={cx("num")}>{Math.round(occ.progress * 100)}%</b></> : <span className={cx("muted")}>{st.text}</span>}</span>
                    <span className={cx(`home-map-berth st-${st.key}`)}>{st.key === 'busy' ? '작업 중' : st.text}</span>
                    <span className={cx("sp-brow-sub")}>
                      {occ ? `${fmtDur(occ.p.etu - t)} 남음, 이안 ${fmt(occ.p.etu)}` : st.next ? `다음 ${vById[st.next.vid]?.name ?? st.next.vid} ${fmt(st.next.etb)}` : '이후 접안 예정 없음'}
                      {occ && st.next ? `, 다음 ${fmt(st.next.etb)}` : ''}
                    </span>
                    {occ && <span className={cx("home-bdetail-bar")}><i style={{
                  width: `${Math.round(occ.progress * 100)}%`
                }} /></span>}
                    <span className={cx("sp-brow-sub tiny")}>DWT {b.maxDwt?.toLocaleString() ?? '-'} 이하, 흘수 {b.maxDraft ?? '-'}m, LOA {b.maxLoa ?? '-'}m{b.products?.length ? `, ${b.products.slice(0, 4).join(', ')}${b.products.length > 4 ? ' 외' : ''}` : ''}{b.approxPos ? ', 지도 위치는 근사값' : ''}</span>
                  </button>;
          })}
            </div>}

          {!fixed && <div className={cx("sp-empty")}>
              <Icon icon="calendar" size={20} />
              <p className={cx("strong")}>확정된 스케줄이 없습니다</p>
              <p className={cx("small muted")}>아래는 {plan.label}(체선료 최저) 기준 예상입니다. 「후보 비교·확정」에서 확정하면 {pier ? `${pier.name}의 ` : ''}확정 스케줄과 예정 경로로 바뀝니다.</p>
              <Button size="small" intent="primary" icon="comparison" onClick={() => go('compare')}>후보 비교·확정으로</Button>
            </div>}

          <Group label={pier ? `선석별 72시간 (${fmt(g0)}부터)` : `부두별 72시간 (${fmt(g0)}부터, 줄 하나 = 선석 하나)`} count={pier ? pier.berths.length : piers.length}>
            <div className={cx("home-sched-gantt")}>
              {pier ? pier.berths.map(b => <div key={b.id} className={cx(`home-sched-row ${berthSel === b.id ? 'sel' : ''}`)}><span className={cx("home-sched-name")}>{b.code}</span><div className={cx("home-sched-track")}>
                  {plan.placements.filter(p => p.bid === b.id && inWindow(p)).map(p => <Bar key={p.vid} p={p} v={vById[p.vid]} g0={g0} t={t} />)}
                  <i className={cx("home-sched-now")} style={{
                  left: `${(t - g0) / H72 * 100}%`
                }} />
                </div></div>) : piers.map(pr => <div key={pr.id} className={cx("home-sched-row pier")} role="button" tabIndex={0} onClick={() => onPickPier(pr.id)} onKeyDown={e => {
              if (e.key === 'Enter') onPickPier(pr.id);
            }} title={`${pr.name} 보기`}><span className={cx("home-sched-name")}>{tabLabel(pr.id)}</span><div className={cx("home-sched-track")}>
                  {pr.berths.map(b => <div key={b.id} className={cx("home-sched-lane")}>
                    {plan.placements.filter(p => p.bid === b.id && inWindow(p)).map(p => <Bar key={p.vid} p={p} v={vById[p.vid]} g0={g0} t={t} label={false} />)}
                  </div>)}
                  <i className={cx("home-sched-now")} style={{
                  left: `${(t - g0) / H72 * 100}%`
                }} />
                </div></div>)}
              <div className={cx("home-sched-axis")}>{[0, 24, 48, 72].map(h => <span key={h} className={cx("num")}>{fmt(g0 + h * 60)}</span>)}</div>
            </div>
          </Group>

          {GROUPS.map(g => {
          const list = rows.filter(p => groupOf(p) === g.key);
          if (!list.length) return null;
          return <Group key={`${tab}-${g.key}`} label={g.label} count={list.length} open={g.key === 'on' || g.key === 'next' || g.key === 'later' && !!pier}>
                {list.map(p => {
              const v = vById[p.vid];
              const ph = phaseOf(p);
              return <button type="button" key={p.vid} className={cx(`sp-item ${g.key}`)} onClick={() => onOpenVessel(p.vid)}>
                      <i className={cx(`sp-check ${g.key}`)} aria-hidden="true" />
                      <span className={cx("sp-item-name")}>{v?.name ?? p.vid}<span className={cx("muted")}>, {v?.product} {v?.dir}</span></span>
                      <span className={cx("sp-meta")}>
                        <span><Icon icon="time" size={11} />접안 <span className={cx("num")}>{fmt(p.etb)}</span></span>
                        <span className={cx("sp-code")}>{bById[p.bid]?.code ?? p.bid}</span>
                        <span className={cx("sp-chip")}><Icon icon="flag" size={10} />이안 <span className={cx("num")}>{fmt(p.etu)}</span></span>
                        {ph === 'waiting' && <span className={cx("c-amber")}>정박지 대기 {fmtDur(t - (p.eta ?? v.eta))}</span>}
                        {g.key === 'next' && <span className={cx("c-accent")}>{fmtDur(p.etb - t)} 뒤</span>}
                        {p.night && <span className={cx("muted")}>야간 접안</span>}
                      </span>
                    </button>;
            })}
              </Group>;
        })}
          {!pier && <p className={cx("sp-note tiny muted")}>[제안] 우측 전체 스케줄은 팀 토의 중인 안입니다. 하역팀 연락처는 가상 값입니다.</p>}
        </div>
      </div>
    </aside>;
}
export default withStyles(SchedulePanelView, [ownedStyles]);
