# D-MIN 운영 콘솔 프로토타입 (Palantir 스타일)

[D-MIN-prototype](https://github.com/team-laytime/D-MIN-prototype)(Vue)의 화면 흐름과 계산을 그대로 두고, React + [Blueprint](https://blueprintjs.com/)(Palantir 공식 UI 툴킷)로 다시 만든 버릴 코드다(11-26부터 라이트 모드만 씀, 다크는 주소에 `?theme=dark`). Palantir Gotham 같은 운영 콘솔 느낌이 이 프로젝트에 맞는지 확인하는 용도다.

- 계정: 12-02부터 서버(D-MIN-server) 로그인이다. 관리자가 승인한 계정의 사번으로 들어오고, 역할(스케줄러 · 이용자 · 체선료 지불 · 계약 · 관리자)에 따라 메뉴가 나뉜다.
- **서버 통합 진행 상황 · 단계별 체크리스트: [docs/server-integration.md](docs/server-integration.md)**
- 디자인 규칙: [DESIGN.md](DESIGN.md)

```bash
bun install && bun run dev   # http://localhost:5175
VITE_CLAIM_CONTRACT_API=server bun run dev   # 청구 · 계약 화면도 서버로(기본은 목업, docs/server-integration.md 7단계)
```

## 데이터와 계산 (12-02부터 서버)

- 데이터 · 계산 · 계정은 모두 **D-MIN-server**가 한다. 화면은 `/api`만 부르고(`src/api/client.js` 한 곳), 서버 응답을 예전 화면 모양으로 바꾸는 층은 `src/api/planning.js` · `src/api/auth.js` · `src/api/accounts.js`다. 화면이 엔진 · 전처리 · 리스크를 직접 부르지 않는다.
- 데이터는 데이터 팀의 1년 묶음(재고 보정까지 끝난 `optimizer_2025-01-01`)을 서버 DB에 적재한 것이다. **비공개 데이터라 이 저장소에는 두지 않는다.**
- 로컬 실행: 저장소들을 나란히 두고 D-MIN-infra `local/README.md`(Docker로 DB · Redis · 엔진 · 전처리 · 리스크 · 서버) → `bun run dev`. 개발 서버가 `/api`를 `127.0.0.1:8080`으로 넘긴다. 순서와 계정은 [docs/server-integration.md](docs/server-integration.md) 「로컬에서 돌려 보기」.
- `tools/real-data/build_reference_data.mjs`: 서버 기준정보 JSON(선석 · 부두 묶음 · 제품군 · 선박명표)을 한 번 만드는 스크립트. 결과는 저장소 밖(D-MIN-infra `local/data/`).
- 서버 API · 규칙: D-MIN-server `README.md` · `docs/adr/` · `docs/onboarding/`. 서버로 옮기기 전 화면(데이터 파일 · 엔진 직접 호출)은 태그 `pre-server-integration`.
- 금액은 데이터 팀 가상 계약 기준이라 안끼리 비교하는 값이다. 부두 하역팀 연락처도 가상이다.
- 배포: `main`에 푸시하면 D-MIN-infra가 화면 이미지를 만들어 EKS에 올린다(`.github/workflows/eks.yml`). 화면과 `/api`는 같은 주소여야 한다. 배포 · 클라우드 데이터는 인프라 팀(체크리스트 9단계).

## 프론트 파일 구조

[참고 저장소](https://github.com/plers-org/Front-end/tree/dev)의 화면·공통 컴포넌트·API·상태·유틸리티 분리 원칙을 적용했다. React/Vite와 Blueprint는 유지하며, 업무 규칙·API 요청·화면 디자인을 바꾸지 않는 구조 변경이다.

```text
src/
  pages/                 # 14개 화면 진입점: 기능 컴포넌트 조합
    auth/LoginPage.jsx
    planning/ScenarioInputPage.jsx
    comparison/ComparePage.jsx
    screenRegistry.js    # 지연 로딩·미리 읽기 등록
  components/
    common/              # Panel, Screen, Stats, 상태, 오류 경계
    layout/              # Shell, Brand, Clock, 기준 시각 선택
    auth/                # AuthLayout, LoginForm, Signup
    planning/            # 선박·부두·탱크·기상 입력 요소
    comparison/          # 후보 비교·확정·실시간 탐색 요소
    operations/          # 지도 화면·입항 목록·부두 현황
      primitives/        # 여러 구성 요소가 함께 쓰는 styled 컴포넌트
    timeline/            # 간트·타임라인
    contracts/           # 문서·추출값·원문 검토
    claims/              # 청구 목록·쟁점·수정·시나리오
    mail/                # 메일·첨부·본문 표
    ...                  # 나머지 업무별 컴포넌트
  api/                   # client, 인증, 계정, 계획 API 어댑터
  stores/                # AppProvider, 업무 저장소, 테마
  hooks/                 # 업무별 상태·구독·지도 수명·동작
  utils/                 # 시각·계약·리스크·판단 등 계산/변환
    views/               # 화면별 표시값·상수·서식 변환 (JSX 없음)
  styles/                # 토큰·기본 스타일·Blueprint/Leaflet 연동
  constants/             # 안내 투어 정의
  tests/unit/            # 단위 테스트
```

### 컴포넌트와 CSS 경계

- `pages`는 화면 진입과 조합을 담당한다. 폼·표·대화상자·차트·입력 요소는 `components`에, 재사용 상태·동작은 `hooks`에 둔다.
- 화면과 공통 요소의 스타일은 **Emotion `styled`**로 해당 `.jsx` 안에 둔다. 여러 파일에서 함께 쓰는 styled 요소는 업무 폴더의 `primitives/`나 `common/`으로 분리한다. CSS Modules와 전용 스타일 연결 래퍼는 사용하지 않는다.
- 전역 스타일은 `styles/index.css`에서 순서를 명시한다. 색상·글꼴 토큰, 기본 설정, 작은 유틸리티, Blueprint/Leaflet 연동과 인쇄 등 문서 수준 규칙만 남긴다. 공통 패널·표·상태 표시도 Emotion 컴포넌트다.
- 기존 투어·Leaflet·검증 스크립트가 사용하는 클래스 이름은 DOM 훅으로 보존한다. 실제 스타일은 Emotion이 생성한다. 지도 라이브러리가 만드는 HTML은 `MapCanvas`, 편집기의 태그 HTML은 `EditableContent` 내부에서만 스타일을 적용한다.
- JavaScript/JSX를 유지한다. TypeScript나 별도 Babel 플러그인 없이 Vite와 Blueprint를 그대로 사용한다.

```bash
bun run test
bun run check:structure
bun run build
```

구조 검사는 오래된 폴더·CSS 연결 래퍼 잔존, 화면 진입점의 역할, Emotion 스타일 소유, JSX가 섞인 유틸리티·훅, 끊어진 상대 경로를 확인한다. 최초 구조 변경 기록은 `docs/refactor/component-style-verification.json`, Emotion 전환 검증은 `docs/refactor/emotion-style-verification.json`에 있다.

내부 디자인 후속 검증은 `docs/refactor/internal-design-verification.json`에 기록한다. `scripts/structure/internal-visual.mjs`는 상태가 있는 관리자 목록, 리스크 창, 선박 드로어, 입력 탭, 메일·보고서 첨부, 계약 원문과 근거 설명창, 청구 수정·삭제창 등을 원본 빌드와 비교한다. SVG와 가상 요소, 마우스 호버·포커스 상태도 검사한다. 합성 데이터만 사용하며 임시 미리보기 서버는 종료 시 닫힌다.

```bash
node scripts/structure/internal-visual.mjs BASELINE_DIST dist /tmp/dmin-internal-light
WIDTH=1280 HEIGHT=800 THEME=dark node scripts/structure/internal-visual.mjs BASELINE_DIST dist /tmp/dmin-internal-dark
# 특정 흐름만 다시 확인
SCENARIOS=contracts node scripts/structure/internal-visual.mjs BASELINE_DIST dist /tmp/dmin-contract-check
```
