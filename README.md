# D-MIN 운영 콘솔 프로토타입 (Palantir 스타일)

[D-MIN-prototype](https://github.com/team-laytime/D-MIN-prototype)(Vue)의 화면 흐름과 계산을 그대로 두고, React + [Blueprint](https://blueprintjs.com/)(Palantir 공식 UI 툴킷)로 다시 만든 버릴 코드다(11-26부터 라이트 모드만 씀, 다크는 주소에 `?theme=dark`). Palantir Gotham 같은 운영 콘솔 느낌이 이 프로젝트에 맞는지 확인하는 용도다.

- 데모: https://team-laytime.github.io/D-MIN-prototype-palantir/
- 계정: 처음 화면에서 로그인한다(비밀번호 `1234`). 스케줄러(`scheduler`)는 일정을 짜고 확정하고, 이용자(`user`)는 확정된 일정만 본다.
- 디자인 규칙: [DESIGN.md](DESIGN.md)

```bash
bun install && bun run dev   # http://localhost:5175
```

API 키·토큰과 팀 API 주소는 `.env.example`을 `.env.local`로 복사해 넣습니다. `.env.local`은 Git에 올라가지 않으며, 셸에 같은 이름의 값이 있으면 그 값이 우선합니다.

## 데이터와 계산 (11-24: 목 데이터 제거)

- 가상 시나리오(6척, 부두 3곳)와 브라우저 안 전수 탐색(5,760안)은 지웠다. 화면은 **데이터 팀 실데이터 묶음 + 팀 최적화 엔진(CP-SAT) 결과**로만 동작한다.
- 데이터셋 만들기 (엔진 저장소 [D-MIN-optimization](https://github.com/team-laytime/D-MIN-optimization)의 파이썬 환경, Python 3.11~3.12):

  ```bash
  ../D-MIN-optimization/.venv/bin/python tools/real-data/build_dataset.py \
    --engine ../D-MIN-optimization \
    --bundle ../optimizer_data_2025/optimizer_2025-01-01_tank --id real-2025
  ```

  - 1년 묶음으로 `public/data/real-2025.json`을 만듭니다(선박·탱크·기상·배별 여유·과거 하역 실적). 화면에서 기준 시각을 고르고 「최적화」를 누르면 실행합니다. 날짜별 구형 파일에 저장된 후보는 바로 표시합니다.
  - **비공개 데이터라 `public/data/`는 저장소에 올리지 않는다**(.gitignore). 그래서 GitHub Pages 배포본에는 데이터가 없다.
- **최적화:** 텍스트 입력 없이 「최적화」 버튼으로 실행합니다. `scripts/optimization-agent.js`의 MCP 클라이언트가 같은 서버의 MCP 도구를 호출합니다. 입력 고정 → 전처리 1회 → 후보 A·B·C 순서로 비동기 계산 접수·조회 및 리스크 평가입니다. B는 새로 계산한 A로 결정합니다. 계산은 2워커를 사용하며, 엔진은 `BERTH_API_WORKERS=1`로 띄웁니다. `ENGINE_URL`·`PREP_URL`·`RISK_URL` 기본값은 각각 `http://127.0.0.1:8000`·`:8001`·`:8002`입니다.
- **판단 지원:** 최적화가 끝나면 후보마다 실제 적용 조건, 계산 상태, 예상 체선료, 리스크 평가와 유사 과거 사례를 확인할 수 있습니다. [사례 인덱스](docs/precedent-situation-comparison.md#생성과-검증)가 없어도 후보 근거는 표시합니다. 사례는 모의 판단이며, 계획 확정은 스케줄러가 합니다.
- **LLM 에이전트:** A가 나오면 Strategy Agent가 A의 탱크·풍속·리스크를 조회해 B 전략을 고르고, 마지막에 Review Agent가 후보 브리핑을 씁니다. 엔진 계산과 리스크 평가는 그대로 코드가 합니다. 키가 없거나 응답이 늦거나 근거가 맞지 않으면 B는 기존 규칙으로 고릅니다. 브리핑이 실패해도 최적화 결과는 그대로이고, 근거나 금액이 도구 응답과 맞지 않는 문장은 「확인 필요」로 표시합니다. 자세한 흐름은 [프론트 가이드](docs/frontend-guide.md)를 참고하십시오.
- **판단 기록과 피드백:** 확정한 판단을 `/decision-records`에 저장하고, 확정 화면에서 실제 접안 기록과 비교해 편차와 원인 분석(Feedback Agent)을 만듭니다. 스케줄러가 검토를 마친 피드백만 다음 최적화의 에이전트가 참고합니다. 지금은 Vite 서버가 `.dmin/`에 파일로 저장하며, 운영에서는 백엔드가 같은 API로 대체합니다. [판단 기록 저장소 API](docs/decision-memory-api.md)
- **에이전트 평가:** `npm run eval:agents`가 과거 기준 시각마다 규칙 B와 Agent B를 실제로 계산해 비교하고(효과 검증), Agent·브리핑 품질이 기준보다 나빠지면 실패합니다(회귀 평가). [에이전트 평가](docs/agent-evaluation.md)
- 실행은 Vite `dev`·`preview` 서버의 메모리에 저장합니다. 같은 탭을 새로고침하면 실행을 다시 조회합니다. 서버를 재시작하면 이전 실행은 복원하지 않습니다. 정적 GitHub Pages에는 실행 서버가 없습니다. 자세한 내용은 [프론트 가이드](docs/frontend-guide.md)를 참고하십시오.
- 금액은 데이터 팀 가상 계약 기준이라 안끼리 비교하는 값이다. 부두 하역팀 연락처도 가상이다.
- 원본의 실시간 AIS 모드(로컬 demo 서버 필요)는 옮기지 않았다.
- `main`에 푸시하면 GitHub Actions가 Pages로 배포한다.
