# LearnLoopCS — 컴퓨터공학개론 학습·평가 순환형 웹 플랫폼

컴퓨터공학과 1학년 **컴퓨터공학개론** 수업을 위해 설계·제작한 학습-평가 순환형 웹 애플리케이션입니다.

> `평소 학습 → 승인형 시험 → 서버 채점·영역별 분석 → 성적 공개 → 맞춤 복습`

공통 플랫폼 구조(로그인·탭 셸·시험 운영·서버 채점·성적 공개·관리자 분석)와 과목별 학습 콘텐츠(시뮬레이터·개념 카드·연습 문제 슬롯)를 분리하여 다른 교과목에도 재사용할 수 있도록 설계했습니다.

---

## 1. 로컬 실행 방법 (배포 URL 없이 확인하기)

### 사전 준비
- **Node.js 20 LTS 이상** 및 `npm` 설치 필요 ([https://nodejs.org](https://nodejs.org))
- 터미널에서 버전 확인:
  ```bash
  node -v
  npm -v
  ```

### 실행 순서
1. 압축을 푼 프로젝트 폴더에서 터미널(PowerShell / 명령 프롬프트 / Terminal)을 엽니다.
2. 의존성 패키지를 설치합니다.
   ```bash
   npm install
   ```
3. 로컬 개발 서버를 실행합니다.
   ```bash
   npm run dev
   ```
4. 터미널에 표시되는 주소(기본값: `http://localhost:5173`)를 브라우저(Chrome 권장)에서 엽니다.

### 환경 변수 안내
- 본 과제 제출용 압축파일에는 로컬 즉시 실행을 위해 `.env.local`이 포함되어 있습니다. (`VITE_FIREBASE_*`, `VITE_GAS_URL`은 브라우저에 공개되는 클라이언트 연결 설정이며, 비밀 키나 관리자 비밀번호는 포함되지 않습니다.)
- 별도의 Firebase 프로젝트나 Apps Script 서버에 연결해 보시려면 `.env.example`을 참고해 `.env.local` 값을 변경한 뒤 `npm run dev`를 다시 실행하세요.

### 평가자(교수님) 화면 확인 안내
- **학생 모드 확인**: `localhost`는 Firebase Authentication 기본 승인 도메인이므로, 보유하신 Google 계정으로 로그인한 뒤 최초 1회 학번·성명·분반을 등록하시면 **학습 탭 · 학습 이력 · 시험 · 내 결과** 화면을 바로 확인하실 수 있습니다.
  - 시험이 개방(`open`) 상태일 때 시험 화면에 입장하려면 시험 코드가 필요하며, 테스트용 시험 코드는 과제 제출 메모를 통해 별도로 안내해 드립니다.
- **관리자 모드 확인**: **관리자 탭**(문항 관리·시험 운영·시험 미리보기·성적과 분석·성적 공개)은 보안을 위해 Firestore `admins` 컬렉션과 Apps Script `ADMIN_EMAILS`에 등록된 교수자 계정에만 표시됩니다.
  - 관리자 화면에 직접 접속해 확인이 필요하시면 사용하실 Google 이메일을 알려주실 경우 즉시 관리자 권한을 등록해 드리겠습니다. (사전 확인은 함께 제출한 보고서·시연 자료의 관리자 화면을 참고해 주세요.)

### 설치 없이 바로 열어볼 수 있는 독립 학습 시뮬레이터
Node.js 설치 없이도 아래 두 파일은 **파일을 직접 더블클릭(또는 브라우저로 드래그)**하면 바로 동작합니다.
- `public/content/algorithm.html` — 탐색·정렬 알고리즘 인터랙티브 시뮬레이터
- `public/content/logic.html` — 논리회로 게이트 실험실 시뮬레이터

---

## 2. 빌드 및 점검 명령어

```bash
npm run dev      # 로컬 개발 서버 실행 (http://localhost:5173)
npm run build    # TypeScript 타입 검사 및 프로덕션 빌드 (dist/ 생성)
npm run preview  # 프로덕션 빌드 결과물 로컬 미리보기
npm run lint     # Oxlint 코드 정적 분석
```

---

## 3. 프로젝트 폴더 구조

```text
LearnLoopCS_v2/
├── index.html                    # 앱 진입 HTML (Pretendard 글꼴, 메타데이터)
├── package.json                  # 의존성 및 실행 스크립트 (Vite + React + TypeScript)
├── vite.config.ts                # Vite 빌드 설정
├── firestore.rules               # Firestore 접근 제어 및 시험 코드·세션·제출 보안 규칙
├── firestore.indexes.json        # Firestore 인덱스 설정
├── firebase.json                 # Firebase 프로젝트 배포 설정
├── .env.example                  # 환경 변수 템플릿
├── AGENTS.md                     # 프로젝트 설계 원칙 및 구현 기준
├── apps-script/
│   └── Code.gs                   # Google Apps Script 채점·시트 기록·성적 공개·분석 서버 원본
├── public/
│   ├── favicon.svg               # 파비콘
│   ├── icons.svg                 # 보조 아이콘 리소스
│   ├── learning-tabs.json        # 학습 탭 슬롯 설정 (과목별 탭·아이콘·콘텐츠 경로 정의)
│   └── content/
│       ├── algorithm.html        # 자료구조·알고리즘 시뮬레이터 (단일 HTML)
│       ├── logic.html            # 논리회로 시뮬레이터 (단일 HTML)
│       └── ict.json              # 기초 ICT 개념 카드 및 연습 문제 데이터
├── src/
│   ├── App.tsx                   # 인증 상태 분기 및 최상위 앱 엔트리
│   ├── app/                      # 공통 셸(Shell.tsx), 앱 설정(config.ts)
│   ├── components/               # 공통 SVG 아이콘 세트(Icon.tsx), 커스텀 모달(Modal.tsx)
│   ├── lib/                      # Firebase 초기화, 인증 컨텍스트, 공통 타입, KST 날짜 포맷
│   └── features/
│       ├── auth/                 # Google 로그인 화면, 최초 1회 학번·성명·분반 등록 모달
│       ├── learning/             # 학습 슬롯 뷰어(iframe/개념카드·퀴즈), 학습 이력 집계
│       ├── exam/                 # 시험 코드 검증, 응시 안내·동의, 시험지·OMR·타이머·제출·접수·웹캠 보조
│       ├── results/              # 성적 공개 범위 내 내 결과 조회 및 취약 영역 맞춤 복습 연결
│       └── admin/                # 문항 가져오기·검토·확정, 시험 운영, 미리보기, 성적 분석, 성적 공개
└── docs/                         # 화면별 상세 명세(spec-1~4), 검증 체크리스트, 프롬프트 개발 로그
```

---

## 4. 주요 기술 스택 및 설계 특징

- **Frontend**: Vite 8, React 19, TypeScript, CSS 디자인 토큰(Navy `#1B2B5B` · Gold `#D4AF37` 기반)
- **Auth & DB**: Firebase Authentication(Google 로그인), Cloud Firestore(보안 규칙 기반 학생·관리자 격리)
- **Grading Server**: Google Apps Script Web App + Google Sheets(`정답표`, `응시결과`, `삭제기록`)
- **Proctoring Assist**: `@mediapipe/tasks-vision` (웹캠 영상은 학생 기기 내부에서 얼굴 이탈 판별에만 일시 작동하며 서버로 전송·저장하지 않음)
- **보안·공정성 원칙**:
  - 정답표·관리자 이메일·비밀 키는 브라우저 코드에 포함하지 않음
  - 시험 코드 검증·문항 열람·세션 생성은 Firestore 보안 규칙으로 통제
  - 교수자가 성적을 공개하기 전까지 학생 화면에 점수를 표시하지 않음
