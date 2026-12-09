import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// 11-25 폰트: 기업용 솔루션 느낌의 IBM Plex 한 벌(한글 본문 Sans KR + 숫자, 코드 Mono)
import '@fontsource/ibm-plex-sans-kr/400.css';
import '@fontsource/ibm-plex-sans-kr/500.css';
import '@fontsource/ibm-plex-sans-kr/600.css';
import '@fontsource/ibm-plex-sans-kr/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@blueprintjs/core/lib/css/blueprint.css';
import '@blueprintjs/icons/lib/css/blueprint-icons.css';
// 지도 코드는 화면 진입 때 로드하지만, 기본 CSS 순서는 테마 덮어쓰기를 위해 유지한다.
import 'leaflet/dist/leaflet.css';
import "./styles/index.css";
import "./stores/theme.js";
import "./utils/iconLoader.js";
import App from "./App.jsx";
import { AppProvider } from "./stores/AppProvider.jsx";
// Blueprint 창 · 서랍의 닫기 버튼은 읽기 이름이 영어 「Close」로 박혀 있다(라이브러리에 바꿀 칸 없음). 열릴 때마다 「닫기」로.
new MutationObserver(() => {
  for (const b of document.querySelectorAll('button[aria-label="Close"]')) b.setAttribute('aria-label', '닫기');
}).observe(document.body, { childList: true, subtree: true });
createRoot(document.getElementById('root')).render(<StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>);
