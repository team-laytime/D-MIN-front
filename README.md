# D-MIN-front

D-MIN 운영 콘솔 화면이다. React + [Blueprint](https://blueprintjs.com/), 스타일은 Emotion. 라이트 모드만 쓰고 다크는 주소에 `?theme=dark`. 디자인 규칙은 [DESIGN.md](DESIGN.md).

## 서버와의 관계

- 데이터 · 계산 · 계정은 모두 **D-MIN-server**가 한다. 화면은 `/api`만 부르고(`src/api/client.js` 한 곳), 서버 응답을 화면 모양으로 바꾸는 층은 `src/api/`다. 화면이 엔진 · 전처리 · 리스크를 직접 부르지 않는다.
- 서버 API · 규칙은 D-MIN-server `README.md` · `docs/adr/` · `docs/onboarding/`이 기준이다. 서버 응답에 없는 값은 화면에서 다시 계산하지 않고 서버 쪽에서 정한다.
- 값 규칙: 금액은 USD **센트 정수**(화면에서 다시 반올림하지 않음), 소수는 문자열, 시각은 `+09:00` ISO, 엔진 · 파서 JSON 덩어리는 snake_case 그대로, 서버 봉투는 camelCase.
- 청구 · 계약 화면은 빌드 변수 `VITE_CLAIM_CONTRACT_API=server`일 때 서버를 부르고, 없으면 `src/mock/`의 목업을 쓴다. 배포 이미지는 `server`로 빌드한다(D-MIN-infra `front/Dockerfile`).
- 데이터는 데이터 팀의 1년 묶음을 서버 DB에 적재한 것이다. **비공개 데이터라 이 저장소에는 두지 않는다.** 금액은 가상 계약 기준이라 안끼리 비교하는 값이다.

## 로컬에서 돌려 보기

D-MIN-infra `local/README.md`(로컬 개발 전용).

```bash
# 작업 폴더(저장소들이 나란히 있는 곳)에서
docker compose -f D-MIN-infra/local/compose.yaml up -d --build   # DB · Redis · 엔진 · 전처리 · 리스크 · 서버
node D-MIN-front/tools/real-data/build_reference_data.mjs         # 기준정보(처음 한 번, 결과는 D-MIN-infra local/data/)
D-MIN-infra/local/reset.sh                                        # DB를 지우고 1년 묶음 적재
cd D-MIN-front && bun install && bun run dev                      # http://localhost:5175 (/api → 127.0.0.1:8080, 다른 주소는 SERVER_URL)
VITE_CLAIM_CONTRACT_API=server bun run dev                        # 청구 · 계약 화면도 서버로
```

| 계정 | 로그인 | 만드는 법 |
|---|---|---|
| 시스템 관리자 | `admin` / `admin1234` | 서버 `local` 프로필이 만든다 |
| 스케줄러 · 이용자 | 사번 / 신청 때 비밀번호 | 화면 「회원가입」 → 관리자가 확인 체크 후 승인 |
| 체선료 지불 · 계약 담당 | 사번 | 관리자가 권한 변경으로 준다(가입 신청으로는 못 고름) |

## 배포

`main`에 푸시하면 `.github/workflows/eks.yml`이 테스트 · 구조 검사 · 빌드를 돌리고, D-MIN-infra `front` 워크플로가 화면 이미지를 만들어 EKS에 올린다. 화면과 `/api`는 같은 주소여야 한다(세션 쿠키 · XSRF).

## 파일 구조

```text
src/
  pages/                 # 화면 진입점: 기능 컴포넌트 조합 (screenRegistry.js: 지연 로딩 · 미리 읽기)
  components/            # 업무별 컴포넌트(common · layout · auth · planning · comparison · operations · timeline · contracts · claims · mail …)
  api/                   # 서버 호출(client.js)과 응답 변환
  stores/                # AppProvider, 업무 저장소, 테마
  hooks/                 # 업무별 상태 · 구독 · 동작
  utils/                 # 시각 · 계약 · 리스크 · 판단 등 계산 · 변환 (views/: 화면별 표시값, JSX 없음)
  mock/                  # 청구 · 계약 목업(VITE_CLAIM_CONTRACT_API가 server가 아닐 때). 다시 만들기: tools/contract-mock · tools/demurrage-mock
  styles/                # 토큰 · 기본 스타일 · Blueprint/Leaflet 연동
  constants/             # 안내 투어 정의
  tests/unit/            # 단위 테스트
```

- `pages`는 화면 진입과 조합만 한다. 폼 · 표 · 대화상자 · 차트 · 입력 요소는 `components`에, 재사용 상태 · 동작은 `hooks`에 둔다.
- 스타일은 Emotion `styled`로 해당 `.jsx` 안에 둔다. 여러 파일이 함께 쓰는 styled 요소는 업무 폴더의 `primitives/`나 `common/`으로 뺀다. 전역 스타일은 `styles/index.css`(토큰 · 기본 설정 · Blueprint/Leaflet 연동 · 인쇄)만.
- 투어 · Leaflet이 쓰는 클래스 이름은 DOM 훅으로 남긴다. 지도 라이브러리가 만드는 HTML은 `MapCanvas`, 편집기의 태그 HTML은 `EditableContent` 안에서만 스타일을 준다.

```bash
bun run test               # 단위 테스트
bun run check:structure    # 구조 검사: 화면 진입점 역할, Emotion 스타일 소유, JSX가 섞인 유틸 · 훅, 끊어진 상대 경로
bun run build
```
