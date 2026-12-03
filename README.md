# D-MIN 운영 콘솔 프로토타입 (Palantir 스타일)

[D-MIN-prototype](https://github.com/team-laytime/D-MIN-prototype)(Vue)의 화면 흐름과 계산을 그대로 두고, React + [Blueprint](https://blueprintjs.com/)(Palantir 공식 UI 툴킷)로 다시 만든 버릴 코드다(11-26부터 라이트 모드만 씀, 다크는 주소에 `?theme=dark`). Palantir Gotham 같은 운영 콘솔 느낌이 이 프로젝트에 맞는지 확인하는 용도다.

- 계정: 12-02부터 서버(D-MIN-server) 로그인이다. 관리자가 승인한 계정의 사번으로 들어오고, 역할(스케줄러 · 이용자 · 체선료 지불 · 계약 · 관리자)에 따라 메뉴가 나뉜다.
- **서버 통합 진행 상황 · 단계별 체크리스트: [docs/server-integration.md](docs/server-integration.md)**
- 디자인 규칙: [DESIGN.md](DESIGN.md)

```bash
bun install && bun run dev   # http://localhost:5175
```

## 데이터와 계산 (12-02부터 서버)

- 데이터 · 계산 · 계정은 모두 **D-MIN-server**가 한다. 화면은 `/api`만 부르고(`src/lib/api.js` 한 곳), 서버 응답을 예전 화면 모양으로 바꾸는 층은 `src/lib/serverPlan.js` · `src/lib/auth.js` · `src/lib/accounts.js`다. 화면이 엔진 · 전처리 · 리스크를 직접 부르지 않는다.
- **LLM 에이전트(12-03):** 에이전트(D-MIN-agent)도 서버를 거친다. 후보 비교 화면에 B 전략 판단(에이전트가 고른 안 · 규칙 기본안 · 폴백 사유)과 서버가 숫자를 대조한 후보 비교 보고서(AGENT-01, 실패하면 규칙 보고서)를 보이고, 「판단 피드백」 화면에서 확정한 판단을 실적과 비교 · 검토한다. 검토 완료한 피드백만 다음 계산의 에이전트가 참고한다. 화면 규칙: [docs/server-integration.md](docs/server-integration.md) 「에이전트 기능」.
- 데이터는 데이터 팀의 1년 묶음(재고 보정까지 끝난 `optimizer_2025-01-01`)을 서버 DB에 적재한 것이다. **비공개 데이터라 이 저장소에는 두지 않는다.**
- 로컬 실행: 저장소들을 나란히 두고 D-MIN-infra `local/README.md`(Docker로 DB · Redis · 엔진 · 전처리 · 리스크 · 서버) → `bun run dev`. 개발 서버가 `/api`를 `127.0.0.1:8080`으로 넘긴다. 순서와 계정은 [docs/server-integration.md](docs/server-integration.md) 「로컬에서 돌려 보기」.
- `tools/real-data/build_reference_data.mjs`: 서버 기준정보 JSON(선석 · 부두 묶음 · 제품군 · 선박명표)을 한 번 만드는 스크립트. 결과는 저장소 밖(D-MIN-infra `local/data/`).
- 서버 API · 규칙: D-MIN-server `README.md` · `docs/adr/` · `docs/onboarding/`. 서버로 옮기기 전 화면(데이터 파일 · 엔진 직접 호출)은 태그 `pre-server-integration`.
- 금액은 데이터 팀 가상 계약 기준이라 안끼리 비교하는 값이다. 부두 하역팀 연락처도 가상이다.
- 배포: `main`에 푸시하면 D-MIN-infra가 화면 이미지를 만들어 EKS에 올린다(`.github/workflows/eks.yml`). 화면과 `/api`는 같은 주소여야 한다. 배포 · 클라우드 데이터는 인프라 팀(체크리스트 9단계).
