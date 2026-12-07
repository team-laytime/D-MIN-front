import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { NAV, canUse, groupOf } from "../../stores/workspace.js";
import { useInbox } from "../../hooks/useInbox.js";
import Brand from "./Brand.jsx";
import DatasetPicker from "./DatasetPicker.jsx";
import Clock from "./Clock.jsx";
import RunQueue from "./RunQueue.jsx";
import DemoResetDialog from "./DemoResetDialog.jsx";
import { useState } from "react";
import { Tooltip, Button, Popover, Menu, MenuItem, MenuDivider, Icon } from "@blueprintjs/core";
import { preloadScreen } from "../../pages/screenRegistry.js";
function Shell({
  children
}) {
  const {
    role,
    isScheduler,
    tab,
    go,
    scenarioId,
    setScenarioId,
    datasets,
    scen,
    logout,
    resetDemo,
    current,
    version,
    result,
    tour
  } = useApp();
  // 12-07 스케줄러의 시연 초기화는 확인 대화상자를 거쳐 서버 데이터까지 지운다. 다른 역할은 지금처럼 화면 기록만
  const [resetOpen, setResetOpen] = useState(false);
  const serverReset = isScheduler && Boolean(scen?.server?.planInputId);
  const menus = NAV.filter(g => canUse(role.id, g));
  const group = groupOf(tab);
  const stale = isScheduler && current && current.version !== version;
  const best = result.error ? null : result.candidates[0];
  const {
    unread,
    incidents
  } = useInbox();
  const {
    setMailFilter
  } = useApp();
  return <AppGrid className={"app"}>
      <Topbar className={"topbar"}>
        <TopbarBrand className={"topbar-brand"} onClick={() => go(role.home)}>
          <Brand />
          <TopbarSub className={"topbar-sub"}>체선료 최적화 콘솔</TopbarSub>
        </TopbarBrand>
        <TopbarRight className={"topbar-right"}>
          {isScheduler && <DatasetPicker datasets={datasets} scenarioId={scenarioId} onOpen={setScenarioId} />}
          {/* 12-07 서버 계산 대기열(스케줄러만). 예전 서버(404)면 RunQueue가 스스로 숨는다 */}
          {isScheduler && <RunQueue />}
          <Clock />
          {/* 11-26 라이트 모드만 씀: <ThemeToggle /> (다크 코드는 남김, 주소에 ?theme=dark면 다크) */}
          {isScheduler && <Tooltip content="화면을 하나씩 짚는 안내" placement="bottom">
              <Button className={"help-btn"} data-tour="help-btn" variant="minimal" size="small" icon="help" text="사용법" onClick={tour.start} />
            </Tooltip>}
          <Popover placement="bottom-end" content={<Menu>
              <MenuItem disabled icon="person" text={`${role.name} · ${role.title}`} />
              <MenuDivider />
              {serverReset ? <MenuItem icon="reset" intent="danger" text="시연 초기화" label="서버 데이터까지 처음으로" onClick={() => setResetOpen(true)} /> : <MenuItem icon="reset" text="시연 초기화" label="기록·입력 처음으로" onClick={resetDemo} />}
              <MenuItem icon="log-out" text="로그아웃" onClick={logout} />
            </Menu>}>
            <Who variant="minimal" size="small" endIcon="caret-down" className={"who"}>
              {role.name}
            </Who>
          </Popover>
        </TopbarRight>
      </Topbar>

      <NavigationRail className={"rail"} aria-label="메뉴">
        {menus.map(g => <RailGroup key={g.key} className={`rail-group ${group?.key === g.key ? 'on' : ''}`}>
            {g.items.length > 1 && <RailHead className={"rail-head"}>{g.label}</RailHead>}
            {g.items.map(it => <RailItem key={it.id} className={`rail-item ${tab === it.id ? 'on' : ''}`} aria-current={tab === it.id ? 'page' : undefined} onMouseEnter={() => preloadScreen(it.id)} onFocus={() => preloadScreen(it.id)} onClick={() => go(it.id)}>
                {it.no ? <RailNo className={"rail-no num"}>{it.no}</RailNo> : <Icon icon={it.icon} size={14} />}
                <span>{it.label}</span>
                {it.id === 'inbox' && unread > 0 && <RailBadge className={"rail-badge num"} aria-label={`안 읽은 메일 ${unread}통`}>{unread}</RailBadge>}
              </RailItem>).concat(g.key === 'MAIL' && isScheduler && incidents.length > 0 ? [
        // 11-24 최최종: 돌발 상황은 지금 있을 때만 켜진다. 없으면 이 줄 자체가 없다.
        <RailItemRailSub key="incident" className={"rail-item rail-sub hot"} onClick={() => {
          setMailFilter('incident');
          go('inbox');
        }}>
                <Icon icon="warning-sign" size={12} /><span>조건 변경 요청</span><RailBadge className={"rail-badge num hot"} aria-label={`조건 변경 요청 ${incidents.length}건`}>{incidents.length}</RailBadge>
              </RailItemRailSub>] : [])}
          </RailGroup>)}
      </NavigationRail>

      <Workspace className={"work"}>{children}</Workspace>

      <StatusBar className={"statusbar"} />
      {/* 초기화 뒤 기준 시각을 다시 여는 동안에도 알림(토스트)이 남도록 스케줄러에게는 늘 둔다(열리는 것은 메뉴를 눌렀을 때만) */}
      {isScheduler && <DemoResetDialog isOpen={resetOpen && serverReset} onClose={() => setResetOpen(false)} planInputId={scen?.server?.planInputId} baseAt={scen?.request?.start} resetDemo={resetDemo} />}
    </AppGrid>;
}
export default Shell;
const AppGrid = styled.div`
  height: 100vh;
  display: grid;
  grid-template-columns: 212px 1fr;
  grid-template-rows: 44px 1fr 24px;
  grid-template-areas: 'top top' 'rail work' 'status status';
`;
const Topbar = styled.header`
  grid-area: top;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 12px 0 14px;
  background: var(--bg-0);
  border-bottom: 1px solid var(--line-2);

  & {
    white-space: nowrap;
  }
  & * {
    white-space: nowrap;
  }
`;
const TopbarBrand = styled.button`
  display: flex;
  align-items: center;
  gap: 10px;
  border: 0;
  background: none;
  padding: 0;
  color: var(--fg);
  cursor: pointer;
`;
const TopbarSub = styled.span`
  font-size: calc(12px * var(--fs));
  color: var(--fg-2);
  padding-left: 10px;
  border-left: 1px solid var(--line-2);

  @media (max-width: 1200px) {
    & {
      display: none;
    }
  }
`;
const TopbarRight = styled.div`
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 14px;
`;
const Who = styled(Button)`
  font-size: calc(12px * var(--fs));
`;
const NavigationRail = styled.nav`
  grid-area: rail;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 0;
  background: var(--bg-0);
  border-right: 1px solid var(--line-2);
  overflow: auto;
`;
const RailGroup = styled.div`
  & + .rail-group {
    margin-top: 6px;
    padding-top: 8px;
    border-top: 1px solid var(--line);
  }
`;
const RailHead = styled.div`
  padding: 0 14px 4px;
  font-size: calc(11px * var(--fs));
  color: var(--fg-3);
`;
const RailItem = styled.button`
  &.on .rail-no {
    border-color: var(--accent);
    color: var(--accent);
  }
  & {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    height: 32px;
    padding: 0 14px;
    border: 0;
    background: none;
    color: var(--fg-2);
    font-size: calc(13px * var(--fs));
    text-align: left;
    cursor: pointer;
  }
  &:hover {
    background: var(--bg-3);
    color: var(--fg);
  }
  &.on {
    background: var(--accent-wash);
    color: var(--fg);
    box-shadow: inset 2px 0 0 var(--accent);
  }
  &.on .bp6-icon {
    color: var(--accent);
  }
`;
const RailNo = styled.span`
  width: 14px;
  height: 14px;
  display: inline-grid;
  place-items: center;
  font-size: calc(10px * var(--fs));
  border: 1px solid var(--line-3);
  color: var(--fg-2);
`;
const RailBadge = styled.span`
  margin-left: auto;
  min-width: 18px;
  height: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: var(--red);
  color: #fff;
  font-size: calc(10px * var(--fs));
  line-height: 16px;
  text-align: center;

  &.hot {
    background: var(--amber);
  }
`;
const RailItemRailSub = styled.button`
  &.on .rail-no {
    border-color: var(--accent);
    color: var(--accent);
  }
  & {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    height: 32px;
    padding: 0 14px;
    border: 0;
    background: none;
    color: var(--fg-2);
    font-size: calc(13px * var(--fs));
    text-align: left;
    cursor: pointer;
  }
  &:hover {
    background: var(--bg-3);
    color: var(--fg);
  }
  &.on {
    background: var(--accent-wash);
    color: var(--fg);
    box-shadow: inset 2px 0 0 var(--accent);
  }
  &.on .bp6-icon {
    color: var(--accent);
  }
  & {
    height: 28px;
    padding-left: 38px;
    font-size: calc(12.5px * var(--fs));
  }
  &.hot {
    color: var(--amber);
  }
  &.hot .bp6-icon {
    color: var(--amber);
  }
`;
const Workspace = styled.main`
  grid-area: work;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--bg-1);
`;
const StatusBar = styled.footer`
  grid-area: status;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 14px;
  background: var(--bg-0);
  border-top: 1px solid var(--line-2);
  font-size: calc(10.5px * var(--fs));
  letter-spacing: 0.05em;
  color: var(--fg-3);
  white-space: nowrap;
  overflow: hidden;

  & .st {
    color: var(--accent);
  }
  & {
    justify-content: center;
  }
`;
