import { Callout } from '@blueprintjs/core'
import { useApp } from './state/app.jsx'
import { Shell } from './ui/Shell.jsx'
import { Screen } from './ui/kit.jsx'
import { HomeSkeleton, StackSkeleton } from './ui/Skeleton.jsx'
import Login from './screens/Login.jsx'
import Admin from './screens/Admin.jsx'
import Home from './screens/Home.jsx'
import ScenarioInput from './screens/ScenarioInput.jsx'
import Compare from './screens/Compare.jsx'
import Feedback from './screens/Feedback.jsx'
import Mail from './screens/Mail.jsx'
import Inbox from './screens/Inbox.jsx'
import Activity from './screens/Activity.jsx'
import Schedule from './screens/Schedule.jsx'
import ContractDocs from './screens/ContractDocs.jsx'
import ContractTerms from './screens/ContractTerms.jsx'
import ClaimList from './screens/ClaimList.jsx'
import ClaimReview from './screens/ClaimReview.jsx'
import ClaimDashboard from './screens/ClaimDashboard.jsx'
import VesselDrawer from './screens/VesselDrawer.jsx'
import Tour from './screens/Tour.jsx'

// 후보 계산이 필요한 화면만 막는다. 확정 일정은 확정 당시 스냅숏이라 계산 실패와 상관없이 열린다.
const NEEDS_RESULT = ['home', 'compare', 'mail']

export default function App() {
  const { role, auth, logout, tab, result, resetKey, drawer, drawerSim, tour } = useApp()
  // 12-02 서버 세션을 확인하는 동안은 빈 화면(로그인 화면이 잠깐 보였다 사라지지 않게)
  if (!auth.ready) return null
  if (!role) return <Login />
  // 시스템 관리자(서버 ADMIN)는 업무 화면 없이 관리자 화면만 연다. (예전 ?view=admin 주소는 로그인 없이 열려 지웠다)
  if (role.id === 'admin') return <Admin onLogout={logout} />
  let screen
  // 확정 일정 · 계약 문서 · 체선료 청구 화면은 데이터셋 없이 열린다.
  // 12-03 판단 피드백은 서버 확정 기록만 읽으므로 기준 시각을 열지 않아도 된다.
  const opensWithoutDataset = ['ops', 'docs', 'terms', 'claims', 'claim', 'board', 'feedback'].includes(tab)
  if (result.loading && !opensWithoutDataset) {
    // 12-02 처음 불러오는 몇 초 동안 빈 화면 대신 그 화면 배치대로 자리 표시
    screen = {
      home: <HomeSkeleton />,
      input: <Screen tab="input" title="계획 조건" step={1} bodyClass="plan-input plan-stack"><StackSkeleton panels={[['선박', 12, 7]]} /></Screen>,
      compare: <Screen tab="compare" title="후보 비교·확정"><StackSkeleton panels={[['후보 비교', 5, 4], ['배치 결과', 'gantt', 8]]} /></Screen>,
    }[tab] ?? <div className="screen-body"><StackSkeleton panels={[['', 10, 5]]} /></div>
  } else if (NEEDS_RESULT.includes(tab) && result.error) {
    screen = <div className="screen-body"><Callout intent="danger" icon="error" title="데이터를 불러오지 못함">{result.error}</Callout></div>
  } else {
    screen = {
      home: <Home key={resetKey} />,
      input: <ScenarioInput />,
      compare: <Compare />,
      feedback: <Feedback />,
      mail: <Mail />,
      inbox: <Inbox />,
      activity: <Activity />,
      ops: <Schedule />,
      docs: <ContractDocs />,
      terms: <ContractTerms />,
      claims: <ClaimList />,
      claim: <ClaimReview />,
      board: <ClaimDashboard />,
    }[tab]
  }
  return (
    <>
      <Shell>{screen}</Shell>
      {drawer && drawerSim && <VesselDrawer key={`${drawer.simId}-${drawer.vid}-${drawer.mode}`} />}
      {tour.index !== null && <Tour />}
    </>
  )
}
