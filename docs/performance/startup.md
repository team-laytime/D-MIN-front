# 초기 로딩 진단과 로컬 검수 (2026-12-04 KST)

이 문서는 1차 개선 기록이다. 추가 개선과 최신 측정·검증은 [후속 기록](runtime/README.md)을 참고한다.

작업 브랜치: `perf/startup-and-compare-colocation`. 비교 기준은 작업 시작 당시 `main`의 `9dfdfe9`. 측정한 개선 버전은 `c924ab8`(앱 코드 최종 변경 `4617650`)이다. 후속 변경은 측정 도구·기록·독립 미리보기뿐이다. PR·push는 하지 않았다.

사용자 요청에 따라 서버·DB·계정·서버 설정은 변경하지 않았다. 당시 `127.0.0.1:8080`은 접속되지 않았다. 아래 수치는 **실계정/실데이터 성능이 아닌, 같은 고정 응답을 사용하는 프로덕션 빌드의 브라우저 실측**이다. 실제 서버의 TTFB·엔진 계산 시간·권한 판정 속도는 미확인이다.

## 확인한 원인과 변경

1. `App.jsx`가 `auth.ready` 전까지 `null`을 반환했다. 인증과 무관한 중립 진행 문구를 표시해 공백을 줄였다. 권한별 업무 화면은 인증 뒤에만 렌더링한다.
2. `AppProvider`가 `Promise.all([fetchMe(), loadTeams()])`를 기다렸다. 팀 목록은 세션·운영 데이터에 필요하지 않으므로 병렬 요청은 유지하면서 세션만으로 첫 화면과 데이터 요청을 시작한다. 팀 목록을 사용하는 가입 버튼은 목록 완료 전까지 비활성화하고, 완료 시 다시 렌더링한다. 세션 요청의 AbortSignal도 연결했다.
3. 로그인 전에 모든 화면·Leaflet JavaScript를 정적으로 가져왔다. 로그인은 정적 유지, 업무 화면·선박 카드·투어는 `React.lazy`/`Suspense`로 화면 진입 시 로드한다. Home은 인증 직후 기존 스켈레톤을 표시하면서 코드와 데이터 요청을 겹친다. 스켈레톤 배치용 `home.css`와 테마 덮어쓰기 순서가 필요한 Leaflet CSS는 전역 순서를 유지한다.
4. `loadRunResult`의 A→B→C 탱크 요청이 직렬이었다. 독립 요청 3개를 병렬화하고 후보 순서, 없는 후보 제외, 일부 탱크 실패의 빈 배열 대체 동작은 유지했다. 이것은 후보 표시 개선이며 운영 현황 표시와는 별개다.

서버 요청 경로·쿠키·XSRF·역할 매핑·계획 저장·시나리오 선택·실행 접수/SSE 계약은 그대로다. 운영 현황은 `scen.existing`/확정 스냅숏으로 표시하며 **후보 계산 완료를 기다리지 않는다**. 따라서 서버 후보 계산을 빠르게 했다는 결론은 내리지 않는다.

폰트는 기존 IBM Plex KR 400/500/600/700, Mono 400/500/600을 유지했다. 이미 `font-display: swap`이고 네트워크 기록에서 폰트가 로딩 중이어도 화면은 표시됐다. 폰트와 Blueprint 아이콘 다운로드가 업무 데이터와 대역폭을 나눠 쓰는 모습은 확인했지만, 폰트 교체·삭제의 실데이터 영향은 검증하지 않아 변경하지 않았다.

## 측정 조건과 정의

- macOS 26.6.2 / Mac17,2 / arm64, Chrome Headless 153.0.8010.48, Node 26.5.0, Bun 1.4.5, 같은 lockfile과 node_modules.
- `bun run build` 결과를 동일한 임시 HTTP 서버로 gzip 전송했다. Vite 개발 서버/HMR/의존성 사전 번들링 시간은 포함하지 않는다.
- 1440×1000, deviceScaleFactor 1, CPU 4배 감속, RTT 설정 100ms, 다운로드 200,000B/s, 업로드 100,000B/s. 매 샘플 새 Chrome 프로필, 캐시 비활성화. 각 조건 3회씩 순차 실행한 중앙값이며 전체 샘플·최솟값·최댓값은 JSON에 있다.
- 합성 계정 `perf-scheduler`(SCHEDULER), 데이터셋 1, 계획 입력 1/v1, 기준 시각 2025-11-09 09:00 KST, 72시간, 선박 24척·선석 2개. 후보 A/B/C는 $2,400/$2,500/$2,600 고정이며 실제 최적화는 수행하지 않는다. 탱크·리스크는 빈 목록이다.
- 응답 지연은 `/auth/me`와 `/auth/login` 300ms, `/auth/teams` 1,200ms, 나머지 100ms, 후보별 탱크 250ms. 실서버 지연을 추정한 값이 아니라 의존성과 요청 순서를 드러내는 통제 조건이다. 네트워크 제한·브라우저 스케줄링이 더해져 관찰된 요청 시간은 이보다 길 수 있다.
- `anonymous`: 세션 401 → 로그인 화면. `restored`: 세션 200 → 운영 현황. `login`: 세션 401 뒤 같은 합성 계정으로 로그인 폼 제출 → 운영 현황.
- 시각 0은 navigationStart. `firstUI`는 `#root`에 내용이 존재하는 첫 rAF(기존은 로그인, 개선은 세션 확인 문구), `homeShell`은 스켈레톤 포함, `mapData`는 `.home-map-vessel` 표식, `scheduleData`는 기본 그래프 `.pg-bar`를 처음 관찰한 프레임이다. 브라우저의 FCP와 long task도 원본에 기록했다. 정확한 픽셀 paint 완료 시각 대신 DOM을 관찰한 프레임 근사치다.
- 표는 기본 화면이 아니므로 지도 표식 확인 직후 ‘표’를 누르고 첫 데이터 행을 관찰했다. 클릭까지의 대기·자동화 비용을 포함한 navigation→표와 클릭→표를 분리한다. 표가 서버 데이터를 따로 요청하는 구조는 아니다.
- OpenStreetMap 타일은 전후 모두 차단했다. 지도 데이터 수치는 선박/선석 오버레이 기준이며 배경 타일 로딩 시간은 측정하지 않았다.
- 후보 표 확인은 자동화가 표를 연 뒤 수행한다. 후보 표시 시각에는 이 클릭 순서가 포함되므로 순수 서버 계산 시간으로 해석하지 않는다. 탱크 3건의 첫 요청 시작→마지막 응답 완료는 별도 집계했다.

## 최종 결과

단위 ms, 3회 중앙값. 원본: [이전](startup-before.json), [이후](startup-after.json), [집계 및 전체 범위](startup-summary.json).

| 구간 | 이전 | 이후 | 해석 |
|---|---:|---:|---|
| 진입 → 첫 UI | 4,665.7 | 2,460.2 | 개선 후에는 세션 진행 문구, 데이터 아님 |
| 진입 → 로그인 폼 | 4,665.7 | 3,178.8 | 첫 로그인 화면 |
| 세션 401 응답 완료 → 로그인 폼 | 936.7 | 31.0 | 팀 목록 대기 제거 |
| 세션 복원: 진입 → 운영 화면 틀 | 4,651.2 | 3,141.0 | 스켈레톤 포함 |
| 세션 복원: 진입 → 지도 표식·기본 그래프 | 7,129.9 | 5,639.2 | 합성 업무 데이터 표시가 1,491ms 빨라짐 |
| 세션 복원: 진입 → 표 데이터 | 7,157.4 | 5,679.1 | 자동 클릭 포함 |
| 세션 복원: ‘표’ 클릭 → 행 표시 | 7.6 | 12.1 | 한 프레임 안팎, 표 렌더링 개선 주장 안 함 |
| payload 응답 완료 → 지도 표식 | 75.3 | 75.6 | 지도 렌더링 자체는 거의 같음 |
| 세션 복원: 진입 → 후보 금액 표시 | 9,581.6 | 7,756.5 | 자동 비교 화면 진입 포함 |
| A/B/C 탱크 요청 전체 대기 | 762.7 | 269.1 | 직렬→병렬 효과 |
| 로그인 제출 → 운영 화면 틀 | 1,311.5 | 915.2 | 인증 뒤 틀은 빨라짐 |
| 로그인 제출 → 지도 데이터 | 3,076.7 | 3,210.1 | **133ms 증가**, 지도 코드가 로그인 뒤에 로드됨 |
| 로그인 제출 → 표 데이터 | 3,113.5 | 3,245.0 | 자동 클릭 포함, **132ms 증가** |
| 로그인 전 JavaScript 실행(CDP ScriptDuration) | 154.5 | 104.2 | 전체 프로필의 JS 실행 합계 |

초기 필수 JavaScript 그래프는 1,442,767B → 849,300B, 측정 서버 gzip 전송량(응답 헤더 포함)은 381,957B → 216,835B였다. 빌드의 entry 파일 하나만 비교하면 공유 청크를 빠뜨리므로 전체 초기 그래프를 합산했다.

수치상 큰 비용은 프론트 리소스 전송과 불필요한 팀 목록 의존성에 있었다. payload 수신 뒤 실제 지도 렌더링은 약 75ms로 그대로다. 코드에서 확인한 요청 순서는 `/auth/me` → `/datasets` → snapshots → plan-inputs 목록 → current PUT → payload/운영조건/선석/메일/요건 병렬 → scen 표시 → latest run → 후보/리스크 → 탱크다. 나머지 단계는 데이터·권한·현재 입력 선택에 대한 의존성이 있어 임의로 생략하지 않았다. 오래된 데이터셋의 snapshots가 느릴 때 모든 목록을 기다리는 구간, 계획 입력 목록의 페이지 수 등은 **코드상 추가 가설**이며 실서버 병목이라고 확정하지 않았다.

새 로그인에서 버튼 클릭 이후 지도 표시가 소폭 느려진 결과를 포함해 기록했다. 이 측정은 사람이 즉시 로그인하는 조건이며 지도 다운로드를 뒤로 옮긴 비용이 드러난다. 단순히 공백 제거를 실제 데이터 가속으로 합산하지 않는다. 실서버/실계정 전후 수치와 타일 표시는 미측정이다.

원인별 단일 회차 중간 점검도 `/tmp/dmin-perf-auth`, `/tmp/dmin-perf-lazy`, `/tmp/dmin-perf-tanks`에 남겼다(최종 통계에는 합치지 않음). 세션/팀 분리 뒤 지도 6,360ms, 화면 분할 뒤 5,682ms, 탱크 병렬 뒤 탱크 총 대기 약 269ms였다. 이 값은 단일 회차 참고치다.

## Compare 파일 구조

`src/screens/Compare.jsx` 진입점은 그대로 유지했다. 표시 위주의 `CandidateStatus`, `CompareLoading`, `GanttLegend`, `DemList`, `RiskDialog`, `FixList`만 `src/screens/compare/`에 배치했다. `CompareLoading`은 기존 후보 라벨 상수를 props로 받는다. DOM·CSS 클래스·이벤트 props 연결은 유지하며 CSS 파일은 옮기지 않았다. 상태와 이벤트를 가진 `MailDecide`, `CountMoney`, `DecisionHistory`, 후보 선택·확정·리스크 확인 처리는 기존 파일에 남겼다. Colio 원본 프로젝트는 이 작업 공간에 없어 사용자가 지정한 화면 근처 배치 원칙을 적용했다.

## 검증과 증거

- 매 변경 단계 `git diff --check`, diff 검토, `bun run build` 통과. 마지막 전체 `node --test src/lib/*.test.js`: 56/56 통과.
- 추가 테스트: A/B/C 탱크 요청이 동시에 시작되는지, 응답 순서가 뒤집혀도 후보 순서를 지키는지, B 탱크 500 시 기존 빈 배열 대체가 유지되는지, 동일 signal이 전달되는지 확인.
- 기존/개선 프로덕션 빌드 양쪽의 합성 브라우저 검증: 로그인 폼, 세션 복원, 지도 표식·표 24행, 후보 B 선택→배치 변경, 체선 선박 행 클릭, ETA 변경→PATCH→POST runs→SSE→A/B/C, 기준 시각 변경→지도 재표시 통과. 역할별 실서버 권한, 실데이터 최적화 결과, 확정·메일·리스크 대화상자·외부 타일은 이 검증 범위 밖이다.
- 분리한 6개 함수의 JSX 본문을 원본과 문자열 대조했다(export와 라벨 props 치환 제외). 운영 현황/후보 비교 캡처를 눈으로 확인했고 전후 파일 SHA256도 일치했다.
- 운영 현황 PNG SHA256: `2ce7db22a220f5eacacade900ceaa41246c187a383441573c96704d2412c3a91`.
- 후보 비교 PNG SHA256: `23e75617854020230e20cce8b28364832558cfa7b60a8cf430379d76186dd806`.
- 캡처·회차별 Resource Timing·실행 metrics·Chrome trace 파일: 작업 폴더 `../output/dmin-startup/{baseline,improved}/`. DevTools Performance에서 `restored-1.trace.json` 등을 불러올 수 있다. 여기는 프론트 저장소 밖 로컬 증거 폴더다.

## 로컬 실행

이 PC에는 전역 `bun` 명령이 없어서 프로젝트 상위의 `.tools/bin/bun`에 Bun 1.4.5를 준비했다. 셸 설정은 변경하지 않았다. 기존 버전 worktree `../D-MIN-front-before`는 `9dfdfe9` detached HEAD이며, 같은 node_modules를 링크해 두었다.

실제 API가 연결된 기존 사용자 환경에서 확인할 때(이 작업에서 서버는 띄우거나 변경하지 않음):

```sh
# 터미널 1: 개선 버전
cd /Users/largeredjade/Downloads/team-laytime/D-MIN-front
../.tools/bin/bun run dev --port 5175 --strictPort
# http://localhost:5175

# 터미널 2: 기존 버전
cd /Users/largeredjade/Downloads/team-laytime/D-MIN-front-before
../.tools/bin/bun run dev --port 5176 --strictPort
# http://localhost:5176
```

서버 없이 프론트 화면을 직접 검수하려면 고정 응답 미리보기를 사용할 수 있다. **합성 데이터이고 어떤 아이디/비밀번호도 허용하는 독립 개발 도구**이며 실제 서버로 요청을 전달하지 않는다. 실제 계정 비밀번호를 입력할 필요가 없다.

```sh
# 먼저 각 폴더에서 ../.tools/bin/bun run build
# 아래 두 명령은 개선 버전 폴더에서 각각 별도 터미널로 실행
SERVE_ONLY=1 PORT=5177 node scripts/performance/startup.mjs dist
SERVE_ONLY=1 PORT=5178 node scripts/performance/startup.mjs ../D-MIN-front-before/dist
# http://127.0.0.1:5177 / http://127.0.0.1:5178 (Ctrl+C로 종료)
```

합성 미리보기 포트는 쿠키를 같은 호스트에서 공유하므로 로그아웃/새로고침 시 다른 포트 로그인 상태에도 영향을 줄 수 있다. 독립 시크릿 창/프로필을 쓰면 분리된다. 지원하는 기능은 위 합성 검증 범위로 제한된다. 현재 두 미리보기는 5177(개선)·5178(기존)에서 실행 중이며, 종료 후에는 위 명령으로 다시 띄울 수 있다. 최종 미리보기 도구에서도 두 버전의 로그인→24행 표→A/B/C→새로고침 세션 복원→로그아웃을 추가 확인했다.

검수할 항목: 인증 중 진행 문구→올바른 역할의 메뉴, 운영 현황 지도·기본 그래프·표와 선박 카드, 후보 A/B/C 금액·선택·배치·리스크, ETA 변경 후 다시 계산, 기준 시각 전환. 실제 서버 검수 시 같은 계정·데이터셋 ID·기준 시각·일수·planInput ID/version·최근 run ID/status·확정 상태·네트워크/CPU 제한·캐시 여부를 기록하고 비교한다. 첫 실행(새 run 계산)과 기존 성공 run 재사용은 따로 비교한다.

브라우저 측정을 다시 실행하려면:

```sh
# baseline worktree를 빌드한 뒤 개선 버전 폴더에서
SMOKE=1 node scripts/performance/startup.mjs ../D-MIN-front-before/dist ../output/dmin-startup/recheck-before 3
SMOKE=1 node scripts/performance/startup.mjs dist ../output/dmin-startup/recheck-after 3
node scripts/performance/summarize.mjs ../output/dmin-startup/recheck-before/results.json ../output/dmin-startup/recheck-after/results.json
```

## 커밋

| 커밋 | 내용 |
|---|---|
| `c6ab13c` | 독립 측정 도구·Chrome trace |
| `8e12025` | 합성 지도 좌표·메뉴 탐색 보완 |
| `ca8135d` | 세션 진행 문구·팀 목록 대기 분리 |
| `fcaaa05` | 화면·지도 JavaScript 지연 로딩 |
| `2874369` | 후보별 탱크 병렬 요청·회귀 테스트 |
| `8660278` | Compare 표시 컴포넌트 분리(별도 커밋) |
| `4617650` | Leaflet CSS 테마 적용 순서 보존 |
| `c924ab8` | 로그인·재계산·시나리오 전환 브라우저 검증 |

후속 기록 커밋은 측정 JSON·집계 도구·이 문서·서버 없는 미리보기를 포함한다. 로컬 검수 후 사용자가 PR 생성을 요청하면 그때 main 대상으로 생성하고 병목, 변경, 조건/전후 수치, 구조 변경과 검증 한계를 본문에 기재한다.
