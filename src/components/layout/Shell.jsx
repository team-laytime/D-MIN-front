import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { NAV, canUse, groupOf } from "../../stores/workspace.js";
import { useInbox } from "../../hooks/useInbox.js";
import Brand from "./Brand.jsx";
import DatasetPicker from "./DatasetPicker.jsx";
import BaseTimePicker from "./BaseTimePicker.jsx";
import RunQueue from "./RunQueue.jsx";
import DemoResetDialog from "./DemoResetDialog.jsx";
import DemoCheckpointDialog from "./DemoCheckpointDialog.jsx";
import { getCheckpoint, checkpointMenu } from "../../api/demoCheckpoint.js";
import { useEffect, useState } from "react";
import { Button, PopoverNext, Menu, MenuItem, MenuDivider, Icon } from "@blueprintjs/core";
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
  // 시연 기준점: 앱이 열릴 때와 메뉴를 열 때 상태를 읽는다. ckDialog는 'restore' | 'save' | null
  const [ckStatus, setCkStatus] = useState(null);
  const [ckDialog, setCkDialog] = useState(null);
  const loadCk = () => getCheckpoint().then(setCkStatus, () => setCkStatus(null));
  useEffect(() => {
    loadCk();
  }, []);
  const ck = checkpointMenu(role.id, ckStatus);
  const serverReset = isScheduler && Boolean(scen?.server?.planInputId);
  const menus = NAV.filter(g => canUse(role.id, g));
  // 12-07 메일함은 왼쪽 메뉴 대신 오른쪽 위에 기호와 안 읽은 수만
  const hasMail = menus.some(g => g.key === 'MAIL');
  const group = groupOf(tab);
  const stale = isScheduler && current && current.version !== version;
  const best = result.error ? null : result.candidates[0];
  const {
    unread
  } = useInbox();
  return <AppGrid className={"app"}>
      <Topbar className={"topbar"}>
        <TopbarBrand className={"topbar-brand"} onClick={() => go(role.home)}>
          <Brand />
          <TopbarSub className={"topbar-sub"}>체선료 최적화 콘솔</TopbarSub>
        </TopbarBrand>
        {/* 12-07 왼쪽 메뉴를 위로 올렸다: 묶음마다 줄로 나누고, 「접안 계획 업무」는 번호 그대로 */}
        <TopNav aria-label="메뉴">
          {menus.filter(g => g.key !== 'MAIL').map(g => <TopNavGroup key={g.key} className={group?.key === g.key ? 'on' : ''}>
              {g.items.map(it => <TopNavItem key={it.id} type="button" className={tab === it.id ? 'on' : ''} aria-current={tab === it.id ? 'page' : undefined} onMouseEnter={() => preloadScreen(it.id)} onFocus={() => preloadScreen(it.id)} onClick={() => go(it.id)}>
                  {it.no ? <RailNo className={"rail-no num"}>{it.no}</RailNo> : <Icon icon={it.icon} size={14} />}
                  <span>{it.label}</span>
                </TopNavItem>)}
            </TopNavGroup>)}
        </TopNav>
        <TopbarRight className={"topbar-right"}>
          {/* 12-07 서버 계산 대기열(스케줄러만) */}
          {isScheduler && <RunQueue />}
          {/* 12-07 스케줄러는 시계를 눌러 현재 시각(기준 시각)을 바꾼다. 다른 계정도 시계를 눌러 이 브라우저에서만 바꾼다(BaseTimePicker) */}
          {isScheduler ? <DatasetPicker datasets={datasets} scenarioId={scenarioId} onOpen={setScenarioId} /> : <BaseTimePicker />}
          {/* 11-26 라이트 모드만 씀: <ThemeToggle /> (다크 코드는 남김, 주소에 ?theme=dark면 다크) */}
          {hasMail && <MailBtn variant="minimal" size="small" icon="inbox" active={tab === 'inbox'} aria-label={`메일함, 안 읽은 메일 ${unread}통`} title="메일함" onMouseEnter={() => preloadScreen('inbox')} onClick={() => go('inbox')}>
              <RailBadge className={`rail-badge num ${unread > 0 ? '' : 'zero'}`}>{unread}</RailBadge>
            </MailBtn>}
          {/* 12-07 옛 Popover는 React 19에서 위치를 못 잡아 왼쪽 위에 떴다(Blueprint 경고 POPOVER_WARN_REACT19) → PopoverNext */}
          <PopoverNext placement="bottom-end" onOpening={loadCk} content={<Menu>
              <MenuItem disabled icon="person" text={`${role.name} · ${role.title}`} />
              <MenuDivider />
              {isScheduler && <MenuItem icon="help" text="사용법" label="화면을 하나씩 짚는 안내" onClick={tour.start} />}
              {/* 12-07 스케줄러는 확인 대화상자를 거쳐 서버 데이터까지 지운다. 다른 역할은 지금처럼 화면 기록만 */}
              {serverReset ? <MenuItem icon="reset" intent="danger" text="시연 초기화" label="서버 데이터까지 처음으로" onClick={() => setResetOpen(true)} /> : <MenuItem icon="reset" text="시연 초기화" label="기록·입력 처음으로" onClick={resetDemo} />}
              {ck.showRestore && <MenuItem icon="history" text="시연 처음으로" label={ck.restoreDisabledReason ?? undefined} disabled={Boolean(ck.restoreDisabledReason)} onClick={() => setCkDialog('restore')} />}
              {ck.showSave && <MenuItem icon="floppy-disk" text="시연 기준점 저장" onClick={() => setCkDialog('save')} />}
              <MenuItem icon="log-out" text="로그아웃" onClick={logout} />
            </Menu>}>
            <Who variant="minimal" size="small" endIcon="caret-down" className={"who"} data-tour="help-btn">
              {role.name}
            </Who>
          </PopoverNext>
        </TopbarRight>
      </Topbar>

      <Workspace className={"work"}>{children}</Workspace>

      <StatusBar className={"statusbar"} />
      {/* 초기화 뒤 기준 시각을 다시 여는 동안에도 알림(토스트)이 남도록 스케줄러에게는 늘 둔다(열리는 것은 메뉴를 눌렀을 때만) */}
      {isScheduler && <DemoResetDialog isOpen={resetOpen && serverReset} onClose={() => setResetOpen(false)} planInputId={scen?.server?.planInputId} baseAt={scen?.request?.start} resetDemo={resetDemo} />}
      <DemoCheckpointDialog isOpen={ckDialog != null} mode={ckDialog ?? 'restore'} status={ckStatus} onClose={() => setCkDialog(null)} onSaved={loadCk} resetDemo={resetDemo} />
    </AppGrid>;
}
export default Shell;
const AppGrid = styled.div`
  height: 100vh;
  display: grid;
  grid-template-columns: 1fr;
  grid-template-rows: 44px 1fr 24px;
  grid-template-areas: 'top' 'work' 'status';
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
const MailBtn = styled(Button)`
  gap: 4px;

  & .rail-badge {
    margin-left: 0;
  }
`;
const TopNav = styled.nav`
  display: flex;
  align-items: center;
  min-width: 0;
  overflow-x: auto;
`;
const TopNavGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;

  & + & {
    margin-left: 8px;
    padding-left: 8px;
    border-left: 1px solid var(--line);
  }
`;
const TopNavItem = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 0;
  background: none;
  color: var(--fg-2);
  font-size: calc(13px * var(--fs));
  cursor: pointer;

  &:hover {
    background: var(--bg-3);
    color: var(--fg);
  }
  &.on {
    background: var(--accent-wash);
    color: var(--fg);
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  &.on .bp6-icon {
    color: var(--accent);
  }
  &.on .rail-no {
    border-color: var(--accent);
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

  &.zero {
    background: var(--fg-3);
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
