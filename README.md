# D-MIN-front

![React](https://img.shields.io/badge/React-19.3.1-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.3.8-646CFF?logo=vite&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-1.9.4-199900?logo=leaflet&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)

> **접안 계획, 확정 일정, 계약 문서, 체선료 청구, 계정 관리를 역할별로 보여 주는 D-MIN 플랫폼의 웹 화면**

> 👋 **처음 합류한 개발자이신가요?**  
> 이 README에서 저장소의 역할과 기술 스택을 먼저 살펴보신 뒤, [**서버와의 관계**](#서버와의-관계)부터 읽어 보시는 걸 추천합니다.  
> 코드를 넘겨받아 운영하시는 분은 [**운영 인수인계 가이드**](#운영-인수인계-가이드-설치와-실행)부터 보시면 됩니다.

---

## 이 저장소의 역할

D-MIN 운영 콘솔 화면입니다. React + [Blueprint](https://blueprintjs.com/), 스타일은 Emotion. 라이트 모드만 쓰고 다크는 주소에 `?theme=dark`. 디자인 규칙은 [DESIGN.md](DESIGN.md).

플랫폼에서 사용자가 직접 쓰는 화면이며, D-MIN-server 하나만 부르고 최적화, 에이전트, 청구, 계약 서비스는 서버가 부릅니다.

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| **Language & Framework** | JavaScript (JSX, ES 모듈), React 19.3.1, Vite 8.3.8 |
| **UI & Styling** | Blueprint 6.23.0, Emotion 11.14.0, Leaflet 1.9.4 (지도) |
| **Quality & Testing** | `node --test` 단위 테스트, 구조 검사(`scripts/structure/check.mjs`) |
| **Deployment** | Bun, GitHub Actions(`.github/workflows/eks.yml`), Nginx, EKS (D-MIN-infra) |

---

## 서버와의 관계

- 데이터 · 계산 · 계정은 모두 **D-MIN-server**가 합니다. 화면은 `/api`만 부르고(`src/api/client.js` 한 곳), 서버 응답을 화면 모양으로 바꾸는 층은 `src/api/`입니다. 화면이 엔진 · 전처리 · 리스크를 직접 부르지 않습니다.
- 서버 API · 규칙은 D-MIN-server `README.md` · `docs/adr/` · `docs/onboarding/`이 기준입니다. 서버 응답에 없는 값은 화면에서 다시 계산하지 않고 서버 쪽에서 정합니다.
- 값 규칙: 금액은 USD **센트 정수**(화면에서 다시 반올림하지 않음), 소수는 문자열, 시각은 `+09:00` ISO, 엔진 · 파서 JSON 덩어리는 snake_case 그대로, 서버 봉투는 camelCase.
- 청구 · 계약 화면은 빌드 변수 `VITE_CLAIM_CONTRACT_API=server`일 때 서버를 부르고, 없으면 `src/mock/`의 목업을 씁니다. 배포 이미지는 `server`로 빌드합니다(D-MIN-infra `front/Dockerfile`).
- 데이터는 데이터 팀의 1년 묶음을 서버 DB에 적재한 것입니다. **비공개 데이터라 이 저장소에는 두지 않습니다.** 금액은 가상 계약 기준이라 안끼리 비교하는 값입니다.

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

로그인 계정과 가입 승인은 [운영 인수인계 가이드 6절](#6-처음-한-번-할-일-로그인과-계정)에 있습니다.

## 배포

`main`에 푸시하면 `.github/workflows/eks.yml`이 테스트 · 구조 검사 · 빌드를 돌리고, D-MIN-infra `front` 워크플로가 화면 이미지를 만들어 EKS에 올립니다. 화면과 `/api`는 같은 주소여야 합니다(세션 쿠키 · XSRF). 자세한 순서는 [운영 인수인계 가이드 5절](#5-방법-c-운영-배포)에 있습니다.

---

## 운영 인수인계 가이드: 설치와 실행

이 장은 코드를 넘겨받은 운영팀이 화면을 빌드하고, 서버와 함께 띄우고, 정상으로 동작하는지 확인하는 순서를 정리합니다. 서버 쪽 설치와 설정은 [D-MIN-server README의 운영 인수인계 가이드](https://github.com/team-laytime/D-MIN-server#운영-인수인계-가이드-설치와-실행)에서 다룹니다.

### 1. 무엇을 함께 띄워야 하나요

화면은 D-MIN-server 하나만 부릅니다(`/api`). 로그인도 서버 세션이므로 서버 없이는 로그인 화면을 넘어갈 수 없습니다. 엔진, 전처리, 리스크 모델, 에이전트, 래퍼는 서버가 부르고, 화면은 직접 부르지 않습니다.

| 구성 요소 | 로컬 주소 | 필요한 화면 | 없을 때 생기는 일 |
| --- | --- | --- | --- |
| D-MIN-server | `127.0.0.1:8080` | 모든 화면 | 로그인 화면에 「서버에 연결하지 못했습니다」가 뜨고 로그인할 수 없습니다 |
| 최적화 엔진과 전처리<br>(`D-MIN-optimization`) | `:8000`, `:8001` | 스케줄러의 계획 조건, 후보 비교와 확정 | 계산이 실패합니다 |
| 리스크 모델<br>(`D-MIN-optimization`) | `:8002` | 후보 비교와 확정 | 후보별 리스크 평가가 실패합니다 |
| AI 에이전트<br>(`D-MIN-agent`) | `:8003` | 후보 추천, 청구 브리핑 | AI 추천과 요약 없이 규칙 결과만 보입니다 |
| 체선료 청구 래퍼<br>(`D-MIN-claim`) | `:8090` | 지불 담당의 체선료 청구 업무 | 청구서와 SOF 추출이 실패합니다 |
| 계약 문서 래퍼<br>(`D-MIN-contract`) | `:8091` | 계약 담당의 계약 문서 업무 | 계약 문서 추출이 실패합니다 |

청구와 계약 화면은 빌드 변수 `VITE_CLAIM_CONTRACT_API=server`일 때만 서버를 부릅니다. 이 값이 없으면 두 래퍼가 없어도 `src/mock/`의 예시 데이터로 화면이 동작합니다.

### 2. 준비물

| 목적 | 필요한 것 |
| --- | --- |
| 화면 개발 서버와 빌드 | [Bun](https://bun.sh)(CI와 이미지 빌드는 Bun 1을 씁니다) |
| 단위 테스트, 구조 검사, 기준정보 만들기 | Node.js(`node --test`, `node scripts/...`, `node tools/...`로 실행합니다) |
| 서버를 함께 띄우기 | 방법 A는 JDK 25와 Docker, 방법 B는 Docker Compose v2와 한 폴더 아래 나란히 클론한 저장소 7개 |

### 3. 방법 A: 서버 하나와 화면만 띄우기

화면을 고치거나 로그인과 계정 화면을 확인할 때 씁니다. 청구와 계약 화면은 예시 데이터로 돕니다. 엔진이 없으므로 접안 계획 계산은 실패합니다.

```bash
# D-MIN-server에서 (PostgreSQL과 Redis를 함께 띄웁니다)
./gradlew bootRun

# D-MIN-front에서
bun install
bun run dev        # http://localhost:5175
```

- 개발 서버는 `/api`를 경로를 바꾸지 않고 `http://127.0.0.1:8080`으로 넘깁니다(`vite.config.js`). 다른 서버를 쓰려면 `SERVER_URL=http://<주소>:<포트> bun run dev`처럼 띄웁니다.
- 주소는 `http://localhost:5175`입니다. 개발 서버가 `localhost`에만 묶이므로 `127.0.0.1:5175`로는 열리지 않을 수 있습니다.

### 4. 방법 B: 전체 서비스와 함께 띄우기 (인수 확인에 권장)

[`D-MIN-infra/local`](https://github.com/team-laytime/D-MIN-infra/tree/main/local)의 Compose가 DB, Redis, 엔진, 전처리, 리스크 모델, 에이전트, 두 래퍼, 서버를 한 번에 띄웁니다. 화면만 개발 서버로 붙입니다. 저장소 클론과 키 설정은 [D-MIN-server README의 방법 B](https://github.com/team-laytime/D-MIN-server#4-방법-b-전체-서비스를-한-pc에서-띄우기-인수-확인에-권장)와 같습니다.

```bash
# 작업 폴더(저장소들이 나란히 있는 곳)에서
docker compose -f D-MIN-infra/local/compose.yaml up -d --build   # 처음에는 이미지 빌드로 몇 분 걸립니다
node D-MIN-front/tools/real-data/build_reference_data.mjs         # 기준정보(처음 한 번, 결과는 D-MIN-infra/local/data/reference-data.json)
D-MIN-infra/local/reset.sh                                        # DB를 지우고 데이터 묶음을 적재합니다
cd D-MIN-front && bun install && VITE_CLAIM_CONTRACT_API=server bun run dev   # http://localhost:5175
```

- `reset.sh` 전에 `D-MIN-infra/local/local.env`를 만들어야 합니다. 넣을 값은 `D-MIN-infra/local/README.md`의 「기준정보 · 데이터 넣기」 절에 있습니다.
- `VITE_CLAIM_CONTRACT_API=server`를 빼면 청구와 계약 화면이 서버 대신 예시 데이터를 씁니다. 인수 확인에서는 반드시 넣습니다.
- 이 Compose는 서버의 `compose.yaml`(방법 A)과 같은 포트를 쓰므로 둘을 동시에 띄우지 않습니다.

### 5. 방법 C: 운영 배포

#### 5-1. 빌드

```bash
bun install --frozen-lockfile
VITE_CLAIM_CONTRACT_API=server bun run build   # 결과물은 dist/
```

`dist/`는 정적 파일(`index.html`과 `assets/`)뿐입니다. `vite.config.js`의 `base: './'`로 상대 경로 빌드를 하므로 어느 경로 아래에서 서비스해도 됩니다.

#### 5-2. 빌드 때 넣는 변수

| 변수 | 쓰는 때 | 효과 |
| --- | --- | --- |
| `VITE_CLAIM_CONTRACT_API` | 빌드(`bun run build`)와 개발 서버 | `server`이면 청구와 계약 화면이 서버를 부릅니다. 다른 값이거나 없으면 `src/mock/`의 예시 데이터를 씁니다. 빌드 결과에 들어가므로 바꾸려면 다시 빌드합니다 |
| `SERVER_URL` | 개발 서버(`bun run dev`)만 | `/api` 프록시 대상입니다. 기본값은 `http://127.0.0.1:8080`이고, 빌드 결과에는 영향이 없습니다 |

화면 코드가 읽는 `VITE_*` 변수는 `VITE_CLAIM_CONTRACT_API` 하나뿐입니다(`src/api/client.js`). 서버 주소는 빌드에 넣지 않습니다. 화면은 언제나 같은 주소의 `/api`를 부릅니다.

#### 5-3. 서비스 조건

- 화면과 서버는 같은 주소로 서비스해야 합니다. 앞단 프록시에서 `/api`는 서버로, 나머지 경로는 `dist/`로 보냅니다. 세션 쿠키와 `XSRF-TOKEN`이 같은 출처를 전제로 동작합니다.
- 화면 경로는 브라우저에서 바뀌므로, 없는 파일 경로는 `index.html`로 돌려줘야 합니다.
- 지금 쓰는 Nginx 설정은 D-MIN-infra의 `front/default.conf.template`입니다. 포트 `8080`, 없는 경로는 `index.html`로, `assets/`는 1년 캐시, `index.html`은 `no-cache`, 글자 파일은 gzip 압축입니다.

#### 5-4. 지금의 배포 (EKS)

- PR과 `main` 푸시에서 [`.github/workflows/eks.yml`](.github/workflows/eks.yml)의 `test` 잡이 `bun install --frozen-lockfile`, `bun run test`, `bun run check:structure`, `bun run build`를 돌립니다. PR에서는 배포하지 않습니다.
- `main` 푸시에서 시험을 통과하면 `deploy` 잡이 D-MIN-infra의 `front` 워크플로를 그 커밋(`front_ref`)으로 부릅니다. 이 저장소는 공개 저장소라 이미지를 직접 만들지 않습니다.
- D-MIN-infra `front/Dockerfile`이 `oven/bun:1`에서 `VITE_CLAIM_CONTRACT_API=server`(빌드 인자 기본값)로 빌드하고, `nginx-unprivileged` 이미지에 `dist/`를 담습니다. 컨테이너는 UID `101`로 실행되며 `8080` 포트를 엽니다.
- 매니페스트는 D-MIN-infra의 `k8s/dmin-front.yaml`(Pod 3개, `Recreate` 배포, `/`로 상태 확인)과 `k8s/ingress.yaml`(`/api`는 `dmin-server`, `/`는 `dmin-front`)입니다.
- 이미지를 바꾼 뒤 rollout, 사이트 200, 화면 경로 200, 배포 뒤 검증을 확인합니다. 하나라도 실패하면 이전 이미지로 되돌리고, 통과하면 태그를 D-MIN-infra의 `k8s/images.env`에 기록합니다.
- `main` 푸시의 시험이 실패하면 `revert` 잡이 그 커밋을 되돌리는 PR을 엽니다.
- 필요한 Secret과 되돌리기 방법은 [`D-MIN-infra/docs/cicd.md`](https://github.com/team-laytime/D-MIN-infra/blob/main/docs/cicd.md)에 있습니다.

### 6. 처음 한 번 할 일: 로그인과 계정

기준정보와 데이터 넣기, 첫 관리자 비밀번호는 [D-MIN-server README 6절](https://github.com/team-laytime/D-MIN-server#6-처음-한-번-할-일-계정과-데이터)을 따릅니다. 화면에서 할 일은 아래와 같습니다.

| 계정 | 로그인 | 만드는 법 |
| --- | --- | --- |
| 시스템 관리자 | `admin` / `admin1234`(로컬)<br>운영은 첫 관리자 비밀번호 | 서버가 만듭니다 |
| 스케줄러, 이용자, 지불 담당, 계약 담당 | 사번 / 신청 때 넣은 비밀번호 | 로그인 화면 「회원가입」에서 역할과 팀을 골라 신청하면 관리자가 승인합니다. 역할은 관리자가 권한 변경으로 바꿀 수 있습니다 |

- 관리자는 업무 메뉴 없이 관리자 화면(계정 신청 승인, 계정 관리)만 봅니다.
- 아이디나 비밀번호가 틀리면(서버 `401`) 화면이 바깥 페이지로 이동합니다. 임시 외부 공개 차단입니다(`src/hooks/auth/useLoginForm.js`). 인수 확인 중에 다른 사이트로 넘어가면 계정 정보를 다시 확인합니다.

### 7. 동작 확인 체크리스트

방법 B로 띄운 뒤 `http://localhost:5175`에서, 운영은 서비스 주소에서 확인합니다.

- [ ] 로그인 화면이 뜨고 「서버에 연결하지 못했습니다」가 보이지 않습니다.
- [ ] 관리자로 로그인하면 관리자 화면이 열리고, 가입 신청을 승인할 수 있습니다.
- [ ] 로그인한 뒤 새로고침해도 로그인이 유지됩니다.
- [ ] 스케줄러 계정은 운영 현황으로 시작하고, 계획 조건에서 계산하면 후보 비교와 확정에 후보 A, B, C가 나옵니다.
- [ ] 이용자 계정은 확정 접안 일정이 열립니다.
- [ ] 계약 담당 계정으로 문서 등록에서 용선 계약서를 한 건 올리면 추출이 끝나고 추출값 검토에 값이 채워집니다.
- [ ] 지불 담당 계정으로 청구서와 SOF를 한 건 접수하면 추출이 끝나고 청구 목록에 나타납니다.
- [ ] 브라우저 개발 도구의 네트워크 탭에서 화면이 같은 주소의 `/api`만 부릅니다.

### 8. 평소 운영

- **상태와 백업**: 화면은 정적 파일이라 따로 저장하는 데이터가 없습니다. 데이터, 로그인, 계산은 모두 서버에 있으므로 백업은 서버 쪽만 하면 됩니다.
- **배포**: `main`에 머지하면 자동으로 배포됩니다. 특정 커밋으로 다시 빌드하려면 D-MIN-infra의 `front` 워크플로를 `front_ref`에 브랜치나 커밋을 넣어 실행합니다.
- **로그**: 화면 Pod에는 Nginx 접속 기록만 남습니다(`kubectl logs deploy/dmin-front`). API 오류는 서버 로그에서 봅니다.
- **캐시**: `assets/` 파일은 이름에 내용 해시가 붙어 1년 동안 캐시되고, `index.html`은 매번 새로 확인합니다. 배포 뒤에는 새로고침하면 새 화면을 받습니다.
- **코드를 고친 뒤**: 올리기 전에 `bun run test`, `bun run check:structure`, `bun run build`를 돌립니다. CI와 같은 검사입니다.

### 9. 문제 해결

| 증상 | 원인과 조치 |
| --- | --- |
| 로그인 화면에 「서버에 연결하지 못했습니다」 | `/api`가 서버에 닿지 않습니다. 개발 서버는 `127.0.0.1:8080`에 서버가 떠 있는지 보거나 `SERVER_URL`을 맞춥니다. 운영은 앞단 프록시의 `/api` 경로와 서버 Pod를 확인합니다 |
| 로그인하자 다른 사이트로 넘어갑니다 | 아이디나 비밀번호가 틀렸습니다(6절의 임시 외부 공개 차단). 로컬 관리자는 `admin` / `admin1234`입니다 |
| 로그인은 되는데 다음 요청에서 다시 로그인 화면으로 돌아갑니다 | 화면과 `/api`의 주소가 다르거나, HTTP 환경에서 Secure 쿠키를 쓰고 있습니다. 같은 주소로 서비스하고, 서버 README 9절을 보고 `SERVER_SERVLET_SESSION_COOKIE_SECURE`를 확인합니다 |
| 청구와 계약 화면에 올린 적 없는 예시 데이터가 보입니다 | `VITE_CLAIM_CONTRACT_API=server` 없이 빌드했거나 개발 서버를 띄웠습니다. 값을 넣고 다시 빌드하거나 개발 서버를 다시 띄웁니다 |
| `http://127.0.0.1:5175`가 열리지 않습니다 | 개발 서버는 `localhost`에만 묶입니다. `http://localhost:5175`로 엽니다 |
| 배포 주소가 `403` | Ingress(`k8s/ingress.yaml`)가 허용한 IP 대역에서만 접속할 수 있습니다. 허용된 네트워크에서 접속합니다 |
| 화면 주소를 새로고침하면 `404` | 앞단 서버가 없는 경로를 `index.html`로 돌려주지 않습니다. 5-3절처럼 설정합니다 |

---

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

- `pages`는 화면 진입과 조합만 합니다. 폼 · 표 · 대화상자 · 차트 · 입력 요소는 `components`에, 재사용 상태 · 동작은 `hooks`에 둡니다.
- 스타일은 Emotion `styled`로 해당 `.jsx` 안에 둡니다. 여러 파일이 함께 쓰는 styled 요소는 업무 폴더의 `primitives/`나 `common/`으로 뺍니다. 전역 스타일은 `styles/index.css`(토큰 · 기본 설정 · Blueprint/Leaflet 연동 · 인쇄)만.
- 투어 · Leaflet이 쓰는 클래스 이름은 DOM 훅으로 남깁니다. 지도 라이브러리가 만드는 HTML은 `MapCanvas`, 편집기의 태그 HTML은 `EditableContent` 안에서만 스타일을 줍니다.

```bash
bun run test               # 단위 테스트
bun run check:structure    # 구조 검사: 화면 진입점 역할, Emotion 스타일 소유, JSX가 섞인 유틸 · 훅, 끊어진 상대 경로
bun run build
```
