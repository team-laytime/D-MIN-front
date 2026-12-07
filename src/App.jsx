import ScreenBody from "./components/common/ScreenBody.jsx";
import styled from "@emotion/styled";
import PlanInputPlanStack from "./components/planning/primitives/PlanInputPlanStack.jsx";
import { Suspense } from "react";
import { Callout } from "@blueprintjs/core";
import { useApp } from "./stores/AppProvider.jsx";
import Shell from "./components/layout/Shell.jsx";
import Screen from "./components/common/Screen.jsx";
import HomeSkeleton from "./components/skeleton/HomeSkeleton.jsx";
import StackSkeleton from "./components/skeleton/StackSkeleton.jsx";
import AsyncVesselDrawer from "./components/vessels/AsyncVesselDrawer.jsx";
import Login from "./pages/auth/LoginPage.jsx";
import { SCREENS } from "./pages/screenRegistry.js";
import CalcButton from "./components/planning/CalcButton.jsx";
import DecideButton from "./components/comparison/DecideButton.jsx";
const {
  admin: Admin,
  home: Home,
  input: ScenarioInput,
  compare: Compare,
  mail: Mail,
  inbox: Inbox,
  activity: Activity,
  ops: Schedule,
  docs: ContractDocs,
  terms: ContractTerms,
  claims: ClaimList,
  claim: ClaimReview,
  board: ClaimDashboard,
  tour: Tour
} = SCREENS;

// 후보 계산이 필요한 화면만 막는다. 확정 일정은 확정 당시 스냅숏이라 계산 실패와 상관없이 열린다.
const NEEDS_RESULT = ['home', 'compare', 'mail'];
export default function App() {
  const {
    role,
    auth,
    logout,
    tab,
    scen,
    result,
    resetKey,
    drawer,
    drawerSim,
    tour,
    go,
    isScheduler
  } = useApp();
  // 역할을 확인하기 전에는 업무 화면이나 로그인 폼 대신 중립적인 진행 상태를 보인다.
  if (!auth.ready) return <CommonSessionLoading className="session-loading" role="status" aria-live="polite">로그인 상태를 확인하고 있습니다…</CommonSessionLoading>;
  if (!role) return <Login />;
  // 시스템 관리자(서버 ADMIN)는 업무 화면 없이 관리자 화면만 연다. (예전 ?view=admin 주소는 로그인 없이 열려 지웠다)
  if (role.id === 'admin') return <Suspense fallback={<CommonSessionLoading className="session-loading" role="status">관리 화면을 불러오고 있습니다…</CommonSessionLoading>}><Admin onLogout={logout} /></Suspense>;
  let screen;
  // 12-07 화면을 불러오는 동안에도 머리(제목 · 단계 · 「계산하기」 · 「확정하기」)는 그대로 둔다. 「계산하기」는 누르면 바로 후보 비교로 넘어간다
  const skeleton = {
    input: <Screen tab="input" title="계획 조건" bodyClass="plan-input plan-stack" bodyAs={PlanInputPlanStack} actions={<CalcButton onClick={() => go('compare')} />}><StackSkeleton panels={[['선박', 12, 7]]} /></Screen>,
    compare: <Screen tab="compare" title="후보 비교·확정" actions={isScheduler && <DecideButton disabled />}><StackSkeleton panels={[['후보 비교', 5, 4], ['배치 결과', 'gantt', 8]]} /></Screen>
  };
  // 확정 일정 · 계약 문서 · 체선료 청구 화면은 데이터셋 없이 열린다. 데이터셋을 불러오지 않는 이용자 · 지불 · 계약 담당 메일함도
  const opensWithoutDataset = ['ops', 'docs', 'terms', 'claims', 'claim', 'board'].includes(tab) || tab === 'inbox' && ['user', 'payer', 'contract'].includes(role.id);
  const waitsForTanks = ['input', 'compare', 'mail'].includes(tab) && scen?.tanksReady === false;
  if (waitsForTanks && scen.tanksError) {
    screen = <ScreenBody className="screen-body"><Callout intent="danger" title="탱크 재고를 불러오지 못함">{scen.tanksError}</Callout></ScreenBody>;
  } else if ((result.loading || waitsForTanks || tab === 'input' && scen?.preview) && !opensWithoutDataset) {
    // 12-02 처음 불러오는 몇 초 동안 빈 화면 대신 그 화면 배치대로 자리 표시
    screen = (tab === 'home' ? <Home key={resetKey} /> : skeleton[tab]) ?? <ScreenBody className="screen-body"><StackSkeleton panels={[['', 10, 5]]} /></ScreenBody>;
  } else if (NEEDS_RESULT.includes(tab) && result.error) {
    screen = <ScreenBody className="screen-body"><Callout intent="danger" icon="error" title="데이터를 불러오지 못함">{result.error}</Callout></ScreenBody>;
  } else {
    screen = {
      home: <Home key={resetKey} />,
      input: <ScenarioInput />,
      compare: <Compare />,
      mail: <Mail />,
      inbox: <Inbox />,
      activity: <Activity />,
      ops: <Schedule />,
      docs: <ContractDocs />,
      terms: <ContractTerms />,
      claims: <ClaimList />,
      claim: <ClaimReview />,
      board: <ClaimDashboard />
    }[tab];
  }
  return <>
      <Shell><Suspense fallback={tab === 'home' ? <HomeSkeleton /> : skeleton[tab] ?? <ScreenBody className="screen-body" role="status"><StackSkeleton panels={[['화면을 불러오는 중입니다', 5, 4]]} /></ScreenBody>}>{screen}</Suspense></Shell>
      {drawer && drawerSim && <AsyncVesselDrawer key={`${drawer.simId}-${drawer.vid}-${drawer.mode}`} />}
      {tour.index !== null && <Suspense fallback={null}><Tour /></Suspense>}
    </>;
}
const CommonSessionLoading = styled.div`
  min-height: 100dvh;
  display: grid;
  place-items: center;
  color: var(--fg-3);
  font-family: var(--sans);
`;
