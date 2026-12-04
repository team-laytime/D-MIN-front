import { useApp } from "../../stores/AppProvider.jsx";
import { NAV, canUse, groupOf } from "../../stores/workspace.js";
import { useInbox } from "../../hooks/useInbox.js";
import Brand from "./Brand.jsx";
import DatasetPicker from "./DatasetPicker.jsx";
import Clock from "./Clock.jsx";
import { Tooltip, Button, Popover, Menu, MenuItem, MenuDivider, Icon } from "@blueprintjs/core";
import { preloadScreen } from "../../pages/screenRegistry.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./layout.module.css";
function Shell({
  children
}) {
  const cx = useCssClassNames([styles]);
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
  return <div className={cx("app")}>
      <header className={cx("topbar")}>
        <button className={cx("topbar-brand")} onClick={() => go(role.home)}>
          <Brand />
          <span className={cx("topbar-sub")}>체선료 최적화 콘솔</span>
        </button>
        <div className={cx("topbar-right")}>
          {isScheduler && <DatasetPicker datasets={datasets} scenarioId={scenarioId} onOpen={setScenarioId} />}
          <Clock />
          {/* 11-26 라이트 모드만 씀: <ThemeToggle /> (다크 코드는 남김, 주소에 ?theme=dark면 다크) */}
          {isScheduler && <Tooltip content="화면을 하나씩 짚는 안내" placement="bottom">
              <Button className={cx("help-btn")} data-tour="help-btn" variant="minimal" size="small" icon="help" text="사용법" onClick={tour.start} />
            </Tooltip>}
          <Popover placement="bottom-end" content={<Menu>
              <MenuItem disabled icon="person" text={`${role.name} · ${role.title}`} />
              <MenuDivider />
              <MenuItem icon="reset" text="시연 초기화" label="기록·입력 처음으로" onClick={resetDemo} />
              <MenuItem icon="log-out" text="로그아웃" onClick={logout} />
            </Menu>}>
            <Button variant="minimal" size="small" endIcon="caret-down" className={cx("who")}>
              {role.name}
            </Button>
          </Popover>
        </div>
      </header>

      <nav className={cx("rail")} aria-label="메뉴">
        {menus.map(g => <div key={g.key} className={cx(`rail-group ${group?.key === g.key ? 'on' : ''}`)}>
            {g.items.length > 1 && <div className={cx("rail-head")}>{g.label}</div>}
            {g.items.map(it => <button key={it.id} className={cx(`rail-item ${tab === it.id ? 'on' : ''}`)} aria-current={tab === it.id ? 'page' : undefined} onMouseEnter={() => preloadScreen(it.id)} onFocus={() => preloadScreen(it.id)} onClick={() => go(it.id)}>
                {it.no ? <span className={cx("rail-no num")}>{it.no}</span> : <Icon icon={it.icon} size={14} />}
                <span>{it.label}</span>
                {it.id === 'inbox' && unread > 0 && <span className={cx("rail-badge num")} aria-label={`안 읽은 메일 ${unread}통`}>{unread}</span>}
              </button>).concat(g.key === 'MAIL' && isScheduler && incidents.length > 0 ? [
        // 11-24 최최종: 돌발 상황은 지금 있을 때만 켜진다. 없으면 이 줄 자체가 없다.
        <button key="incident" className={cx("rail-item rail-sub hot")} onClick={() => {
          setMailFilter('incident');
          go('inbox');
        }}>
                <Icon icon="warning-sign" size={12} /><span>조건 변경 요청</span><span className={cx("rail-badge num hot")} aria-label={`조건 변경 요청 ${incidents.length}건`}>{incidents.length}</span>
              </button>] : [])}
          </div>)}
      </nav>

      <main className={cx("work")}>{children}</main>

      {/* 11-25 아래 상태 줄의 데이터셋, 엔진, 금액 표시를 빼고 임시 문구만 (나중에 바꿈) */}
      <footer className={cx("statusbar")}><span className={cx("statusbar-credit")}>Made by Minkyu</span></footer>
    </div>;
}
export default withStyles(Shell, [styles]);
