import { createAsyncScreen } from "../components/common/AsyncScreen.jsx";
export const SCREENS = {
  admin: createAsyncScreen(() => import("./admin/AdminPage.jsx")),
  home: createAsyncScreen(() => import("./operations/HomePage.jsx")),
  input: createAsyncScreen(() => import("./planning/ScenarioInputPage.jsx")),
  compare: createAsyncScreen(() => import("./comparison/ComparePage.jsx")),
  mail: createAsyncScreen(() => import("./mail/MailPage.jsx")),
  inbox: createAsyncScreen(() => import("./inbox/InboxPage.jsx")),
  activity: createAsyncScreen(() => import("./activity/ActivityPage.jsx")),
  ops: createAsyncScreen(() => import("./schedule/SchedulePage.jsx")),
  docs: createAsyncScreen(() => import("./contracts/ContractDocsPage.jsx")),
  terms: createAsyncScreen(() => import("./contracts/ContractTermsPage.jsx")),
  claims: createAsyncScreen(() => import("./claims/ClaimListPage.jsx")),
  claim: createAsyncScreen(() => import("./claims/ClaimReviewPage.jsx")),
  board: createAsyncScreen(() => import("./claims/ClaimDashboardPage.jsx")),
  drawer: createAsyncScreen(() => import("../components/vessels/VesselDrawer.jsx")),
  tour: createAsyncScreen(() => import("../components/tour/Tour.jsx"))
};
export const preloadScreen = name => SCREENS[name]?.preload();
