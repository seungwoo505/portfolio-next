# 🎨 Portfolio Frontend (Next.js)

**Next.js 16 기반의 반응형 포트폴리오 프론트엔드 애플리케이션**

개인 포트폴리오 웹사이트를 위한 고성능, SEO 최적화된 Next.js 애플리케이션입니다. Next 서버 실행 방식을 기준으로 관리자 대시보드, 블로그, 프로젝트 포트폴리오 등 완전한 기능을 제공합니다.

Node.js 버전은 `.nvmrc`에, npm 버전은 `package.json`의 `packageManager`에 기록합니다. NVM을 사용할 때는 이 디렉터리에서 `nvm use`를 실행합니다. 해당 버전이 아직 없으면 `nvm install`로 설치합니다.

TypeScript 7.1.2 native `tsc`가 `typecheck`와 빌드 선행 검사를 실행합니다. `typescript` 이름에는 Microsoft의 `@typescript/typescript6` 호환 패키지를 alias로 설치해 Next 타입 검사, ESLint와 테스트 변환에 필요한 기존 JavaScript API도 유지합니다.

실제 린트 실행기는 `eslint10` alias의 ESLint 10.14.0입니다. Next의 기존 플러그인이 요구하는 `eslint` 9 API/peer와 공식 `@eslint/compat`를 함께 두며 기존 규칙을 유지합니다. ESLint 9 자체는 지원이 종료된 호환 의존성으로, 주 실행기 버전과 구분합니다. `npm run lint`가 명시된 10 실행기를 사용하므로 직접 `npx eslint`를 실행하는 것과 다릅니다.

### 격리 환경에서 브라우저 검사하기

프로젝트 의존성을 설치한 뒤 처음 한 번 `node node_modules/playwright/cli.js install chromium --only-shell`을 실행합니다. Linux CI에서는 `install` 다음에 `--with-deps`를 추가합니다. 패키지와 브라우저 설치에는 외부 네트워크가 필요합니다.

1. `npm run isolated:build`로 타입 검사와 로컬 모의 API를 사용하는 프로덕션 빌드를 실행합니다.
2. `npm run isolated:check`로 빌드된 앱과 모의 API를 실행하고 Chromium으로 검사합니다. 검사가 끝나면 두 서버가 종료됩니다.
3. `.verification/isolated-smoke/report.json`과 같은 디렉터리의 화면 캡처에서 결과를 확인합니다.

화면을 직접 확인할 때는 `npm run isolated:preview -- --start`로 서버를 유지하고 다른 터미널에서 `npm run isolated:smoke`를 실행할 수 있습니다. 검사는 외부 통신을 차단하며 관리자 입력은 모의 API 메모리에서만 처리합니다.

## 📋 목차

- [주요 기능](#-주요-기능)
- [기술 스택](#-기술-스택)
- [프로젝트 구조](#-프로젝트-구조)
- [설치 및 실행](#-설치-및-실행)
- [환경 설정](#-환경-설정)
- [페이지 구조](#-페이지-구조)
- [컴포넌트 시스템](#-컴포넌트-시스템)
- [API 통합](#-api-통합)
- [성능 최적화](#-성능-최적화)
- [SEO 최적화](#-seo-최적화)
- [배포](#-배포)
- [개발 가이드](#-개발-가이드)

## ✨ 주요 기능

### 🏠 **포트폴리오 홈페이지**

- ✅ 반응형 디자인 (모바일, 태블릿, 데스크톱)
- ✅ 인터랙티브 갤럭시 애니메이션
- ✅ 개인 정보 및 소셜 링크 표시
- ✅ 프로젝트 포트폴리오 갤러리
- ✅ 기술 스택 시각화

### 📝 **블로그 시스템**

- ✅ 블로그 포스트 목록 및 상세 페이지
- ✅ 마크다운 지원 및 구문 강조
- ✅ 태그 기반 분류 및 검색
- ✅ 반응형 블로그 레이아웃
- ✅ SEO 최적화된 블로그 포스트

### 🔐 **관리자 대시보드**

- ✅ JWT 기반 인증 시스템
- ✅ 블로그 포스트 관리 (CRUD)
- ✅ 프로젝트 포트폴리오 관리
- ✅ 연락처 메시지 관리
- ✅ 사이트 설정 관리
- ✅ 활동 로그 및 통계

### 📧 **연락처 시스템**

- ✅ 반응형 연락처 폼
- ✅ 실시간 유효성 검사
- ✅ 성공/에러 토스트 알림

### ⚡ **성능 최적화**

- ✅ Next 서버 실행 배포
- ✅ 이미지 최적화 및 지연 로딩
- ✅ 코드 스플리팅 및 번들 최적화
- ✅ 캐싱 전략
- ✅ Core Web Vitals 최적화

## 🛠 기술 스택

### **Frontend Framework**

- **Next.js 16.5.3** - React 기반 풀스택 프레임워크
- **React 19.3.1** - 사용자 인터페이스 라이브러리
- **TypeScript 7.1.2** - native 타입 검사와 6 API 호환 패키지 병행

### **스타일링**

- **Tailwind CSS 4.3.5** - 유틸리티 우선 CSS 프레임워크
- **Web Animations API** - 목록과 페이지 전환 애니메이션
- **Lucide React** - 아이콘 라이브러리

### **상태 관리**

- **React Context** - 전역 상태 관리
- **Custom Hooks** - 로직 재사용

### **폼 및 유효성 검사**

- **Custom Hooks와 React 상태** - 폼 관리
- **Custom Validation** - 유효성 검사

### **UI/UX**

- **React Hot Toast** - 토스트 알림
- **BlockNote / Mantine** - 블록 편집기와 UI
- **marked / DOMPurify** - Markdown 변환과 HTML 정화

### **개발 도구**

- **ESLint** - 코드 품질 검사
- **TypeScript** - 타입 체킹
- **Turbopack** - 빠른 개발 서버

## 📁 프로젝트 구조

```
portfolio-next/
├── 📄 next.config.ts               # Next.js 설정
├── 📄 tailwind.config.js           # Tailwind CSS 설정
├── 📄 tsconfig.json                # TypeScript 설정
├── 📄 package.json                 # 프로젝트 의존성
│
├── 📁 public/                      # 정적 파일
│   ├── 📄 favicon.svg              # 파비콘
│   ├── 📁 images/
│   │   └── 📄 logo.svg             # 구조화 데이터 로고
│   ├── 📄 robots.txt               # SEO 설정
│   └── 📄 sitemap.xml              # 사이트맵
│
├── 📁 src/
│   ├── 📁 app/                     # Next.js App Router
│   │   ├── 📄 layout.tsx           # 루트 레이아웃
│   │   ├── 📄 page.tsx             # 홈페이지
│   │   ├── 📄 globals.css          # 전역 스타일
│   │   │
│   │   ├── 📁 about/               # 소개 페이지
│   │   │   └── 📄 page.tsx
│   │   │
│   │   ├── 📁 blog/                # 블로그
│   │   │   ├── 📄 page.tsx         # 블로그 목록
│   │   │   └── 📁 post/
│   │   │       └── 📄 [slug]/
│   │   │           └── 📄 page.tsx # 블로그 포스트
│   │   │
│   │   ├── 📁 projects/            # 프로젝트
│   │   │   ├── 📄 page.tsx         # 프로젝트 목록
│   │   │   └── 📁 detail/
│   │   │       └── 📄 [id]/
│   │   │           └── 📄 page.tsx # 프로젝트 상세
│   │   │
│   │   ├── 📁 contact/             # 연락처
│   │   │   └── 📄 page.tsx
│   │   │
│   │   ├── 📁 admin/               # 관리자 대시보드
│   │   │   ├── 📄 layout.tsx       # 관리자 레이아웃
│   │   │   ├── 📄 page.tsx         # 대시보드
│   │   │   ├── 📁 blog/            # 블로그 관리
│   │   │   ├── 📁 projects/        # 프로젝트 관리
│   │   │   ├── 📁 contacts/        # 연락처 관리
│   │   │   └── ...                 # 기타 관리 페이지
│   │   │
│   │   └── 📁 components/          # 페이지별 컴포넌트
│   │       ├── 📄 ClientHome.tsx   # 홈페이지 클라이언트 컴포넌트
│   │       ├── 📄 LoadingSpinner.tsx
│   │       ├── 📄 OptimizedGalaxy.tsx # 갤럭시 애니메이션
│   │       └── 📄 ScrollProgress.tsx
│   │
│   ├── 📁 components/              # 재사용 가능한 컴포넌트
│   │   ├── 📄 Header.tsx           # 헤더
│   │   ├── 📄 Footer.tsx           # 푸터
│   │   ├── 📄 AuthGuard.tsx        # 인증 가드
│   │   ├── 📄 ConditionalLayout.tsx # 조건부 레이아웃
│   │   ├── 📄 ErrorBoundary.tsx    # 에러 바운더리
│   │   ├── 📄 LazyImage.tsx        # 지연 로딩 이미지
│   │   ├── 📄 OptimizedImage.tsx   # 최적화된 이미지
│   │   ├── 📄 Pagination.tsx       # 페이지네이션
│   │   └── 📄 ConfirmModal.tsx     # 확인 모달
│   │
│   ├── 📁 contexts/                # React Context
│   │   └── 📄 AdminContext.tsx     # 관리자 컨텍스트
│   │
│   ├── 📁 hooks/                   # Custom Hooks
│   │   ├── 📄 useApi.ts            # API 호출 훅
│   │   ├── 📄 useAuth.ts           # 인증 훅
│   │   ├── 📄 useDebounce.ts       # 디바운스 훅
│   │   ├── 📄 useForm.ts           # 폼 훅
│   │   ├── 📄 useIntersectionObserver.ts # 교차점 관찰 훅
│   │   └── 📄 useModal.ts          # 모달 훅
│   │
│   ├── 📁 lib/                     # 유틸리티 라이브러리
│   │   ├── 📄 api.ts               # API 클라이언트
│   │   └── 📄 seo.ts               # SEO 유틸리티
│   │
│   ├── 📁 types/                   # TypeScript 타입 정의
│   │   ├── 📄 blog.ts              # 블로그 타입
│   │   ├── 📄 common.ts            # 공통 타입
│   │   ├── 📄 project.ts           # 프로젝트 타입
│   │   ├── 📄 skill.ts             # 스킬 타입
│   │   ├── 📄 user.ts              # 사용자 타입
│   │   └── 📄 index.ts             # 타입 통합 export
│   │
│   └── 📁 utils/                   # 유틸리티 함수
│       ├── 📄 constants.ts         # 상수
│       ├── 📄 format.ts            # 포맷팅 함수
│       ├── 📄 markdown.ts          # 마크다운 처리
│       ├── 📄 performance.ts       # 성능 유틸리티
│       └── 📄 validation.ts        # 유효성 검사
```

## 🚀 설치 및 실행

### **1. 저장소 클론**

```bash
git clone <repository-url>
cd portfolio-next
```

### **2. 의존성 설치**

```bash
npm install
# 또는
yarn install
# 또는
pnpm install
```

### **3. 환경 변수 설정**

```bash
# .env.local 파일 생성
cp .env.example .env.local

# 환경 변수 설정
nano .env.local
```

### **4. 개발 서버 실행**

```bash
# 개발 모드 (Turbopack 사용)
npm run dev

# 또는
yarn dev
# 또는
pnpm dev
```

개발 서버는 `http://localhost:3000`에서 실행됩니다.

### **5. 프로덕션 빌드**

```bash
# 프로덕션 빌드
npm run build

# 빌드 후 Next 서버 실행
npm run start
```

## ⚙️ 환경 설정

### **필수 환경 변수**

```env
# 브라우저 API URL
NEXT_PUBLIC_API_URL=http://127.0.0.1:3333

# Next 서버 내부 fetch URL
INTERNAL_API_URL=http://127.0.0.1:3333

# 운영 서버에서 내부 API를 사용할 수 없을 때 쓰는 공개 조회 주소
# SERVER_PUBLIC_API_FALLBACK_URL=https://api.noonday.io
```

OCI에서는 브라우저용 `NEXT_PUBLIC_API_URL=https://api.noonday.io`를 빌드에 넣습니다. 배포된 Next.js 서버의 `INTERNAL_API_URL`은 `http://127.0.0.1:3333`입니다. 사이트맵과 공유 주소는 [공개 웹 주소](src/lib/site-config.ts)를 따릅니다. 관리자에서 전체 정규 URL을 지정하면 그 주소가 우선합니다. 개발 실행이나 브라우저 API 주소가 루프백인 로컬 빌드에서 `SERVER_PUBLIC_API_FALLBACK_URL`은 루프백 주소만 사용할 수 있습니다.

| 웹 빌드와 실행 환경 | GitHub Actions 변수 | 용도 |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `PORTFOLIO_SITE_URL` | 공개 웹 주소. 기본값은 `https://noonday.io` |
| `NEXT_PUBLIC_API_URL` | `PORTFOLIO_PUBLIC_API_URL` | 브라우저에서 사용할 API |
| `NEXT_PUBLIC_LEGACY_MEDIA_ORIGINS` | `PORTFOLIO_LEGACY_MEDIA_ORIGINS` | 이전의 관리 이미지 주소를 현재 사이트 경로로 연결 |
| `NEXT_PUBLIC_IMAGE_ORIGINS` | `PORTFOLIO_IMAGE_ORIGINS` | 추가 이미지 최적화 허용 출처. 기본값은 빈 목록 |

운영용 주소는 경로와 끝 슬래시가 없는 HTTPS 원본으로 입력합니다. 두 출처 목록은 각각 최대 10개이며 쉼표로 구분합니다. 빌드 전용 API 주소 `PORTFOLIO_BUILD_API_URL`을 생략하면 공개 API로 빌드합니다. 네 공개 값은 빌드의 `.next/portfolio-origins.json`으로 전달합니다. 웹과 API 두 저장소의 호출 설정을 맞추고, 주소가 바뀌면 다시 빌드합니다. 자격 증명을 공개 변수에 넣지 마세요.

### **선택적 환경 변수**

```env
# 개발 도구
ANALYZE=true                    # 번들 분석기 활성화
NODE_ENV=development            # 환경 설정

# 성능 모니터링
NEXT_PUBLIC_GA_ID=GA_MEASUREMENT_ID  # Google Analytics
NEXT_PUBLIC_GTM_ID=GTM-XXXXXXX      # Google Tag Manager
```

## 📄 페이지 구조

### **🏠 공개 페이지**

| 페이지        | 경로                    | 설명                     |
| ------------- | ----------------------- | ------------------------ |
| 홈페이지      | `/`                     | 메인 포트폴리오 페이지   |
| 소개          | `/about`                | 개인 정보 및 소개        |
| 블로그        | `/blog`                 | 블로그 포스트 목록       |
| 블로그 포스트 | `/blog/[slug]`          | 개별 블로그 포스트       |
| 프로젝트      | `/projects`             | 프로젝트 포트폴리오 목록 |
| 프로젝트 상세 | `/projects/[slug]`      | 프로젝트 상세 정보       |
| 연락처        | `/contact`              | 연락처 폼                |
| RSS           | `/rss.xml`              | 공개 블로그의 최신 글     |
| 기본 공유 이미지 | `/og-image.svg`         | 공개 사이트 제목이 들어간 SVG |

### **🔐 관리자 페이지**

| 페이지        | 경로              | 설명               |
| ------------- | ----------------- | ------------------ |
| 관리자 로그인 | `/admin-login`    | 관리자 로그인      |
| 대시보드      | `/admin`          | 관리자 대시보드    |
| 블로그 관리   | `/admin/blog`     | 블로그 포스트 관리 |
| 프로젝트 관리 | `/admin/projects` | 프로젝트 관리      |
| 오픈소스 기여 관리 | `/admin/contributions` | 기여 내역, 홈 대표 PR 순서와 전체 PR 링크 관리 |
| 연락처 관리   | `/admin/contacts` | 연락처 메시지 관리 |
| 사이트 콘텐츠 | `/admin/content` | 홈 구성, 페이지 문구, 메뉴, 기술 별칭, 메일과 AI 설정 |
| 설정 관리     | `/admin/settings` | 공개 범위, 연락처, 소셜 링크, 검색과 공유 |
| 개인정보 관리 | `/admin/personal-info` | 이름·직책·소개·프로필 이미지·이력서 |
| 기술 관리 | `/admin/skills` | 기술과 분류 이름, 표시 순서 |
| 사용자 관리   | `/admin/users`    | 관리자 계정 관리   |

### 사이트 콘텐츠 편집

관리자 메뉴에서 **사이트 콘텐츠**를 엽니다. 조회에는 `settings.read`, 저장에는 `settings.update` 권한이 필요합니다. 분류를 오가며 편집한 뒤 **변경 저장**을 누르면 바뀐 설정을 한 번에 저장합니다. 문구 옆 **기본값**으로 원래 값을 복원한 뒤에도 저장해야 적용됩니다. **변경 취소**는 아직 저장하지 않은 전체 변경을 되돌립니다.

| 편집 위치 | 관리 항목 |
| --- | --- |
| 홈 | 섹션 표시와 순서, 제목과 설명, 버튼, 테마별 이미지, 프로젝트·기술·글 표시 개수 |
| 소개·브랜드 | 기본 사이트 이름, 소개 페이지와 브랜드 이야기, 점검 안내 |
| 프로젝트·블로그 | 기본 정렬, 날짜·조회수 표시, 자동 요약 길이, 상태 색상, 추천 개수, RSS, 목차, 읽기 시간, 댓글 수 |
| 검색·공유 이미지 | 자동 검색 설명 길이, 기본 공유 이미지의 제목 길이·배치·배경색·제목색·강조색과 미리보기 |
| 화면 안내 | 필터·정렬, 페이지 이동, 진행 상태, 목차, 경력·기여, 댓글·문의, 빈 목록과 오류·재시도 안내 |
| 공개 설정 화면 | `/settings`의 제목과 소개, 분류, 켜짐·꺼짐 표시 및 공개 항목별 설명 |
| 연락처 | 문의 폼의 제목·입력란·전송 상태, 사본 안내와 접수 중지 문구 |
| 메뉴·푸터 | 상단·하단 메뉴의 추가·삭제·순서, 본문 바로가기와 테마 전환 안내, 푸터 소개·저작권자·관리자 링크 |
| 기술 별칭 | 프로젝트 필터에서 이전 이름을 현재 이름에 연결 |
| 문의 메일 | 사본과 담당자 알림의 개별 사용 여부, 승인된 발신 주소와 이름, 담당자 주소, 문의자·담당자별 제목과 본문. 미리보기는 예시 데이터 사용 |
| AI 작성 도구 | 요약·키워드 추출 지침, 요약 길이, 키워드 개수, 기술 사전, 로컬 요약 우선 단어, 대체 키워드, 모델 이름 |

**사이트 설정**에서는 검색·공유 이미지, 정규 URL 범위, RSS 개수, 연락처 입력 안내와 전송 버튼, 이미지 정책을 편집합니다. 전체 정규 주소를 지정해도 API와 이미지 저장소 주소는 유지됩니다. 메일과 AI 설정은 공개 응답에서 제외됩니다. SMTP 자격 증명과 API 키는 서버에만 설정합니다.

**프로젝트·블로그**에서 본문 길이와 소제목 수를 지정하면 두 조건을 모두 만족하는 글과 프로젝트에 목차가 나타납니다. 분당 단어 수와 최소 읽기 시간을 바꾸면 기존 글에도 적용됩니다. 댓글 수는 공개 글과 관리자 목록에 공통으로 적용됩니다.

**검색·공유 이미지**의 길이와 색상은 자동으로 생성하는 설명과 이미지에 적용됩니다. 직접 쓴 설명·요약과 개별 대표 이미지, 사이트 설정의 공유 이미지가 우선합니다. **AI 작성 도구**의 지침은 외부 AI를 호출할 때만 사용하며, 길이와 결과 형식은 별도로 지정됩니다.

문구의 `{{count}}`, `{{start}}`, `{{end}}`, `{{limit}}` 표시는 항목별 안내에 따라 각각 한 번씩 남겨 주세요. 문구 전체를 저장해도 등록된 항목을 모두 처리합니다. 다른 페이지에서 공개 설정 화면으로 이동하다가 조회에 실패하면 이미 읽어 둔 실패 안내를 사용합니다. 처음 접속할 때 설정을 가져오지 못하면 기본 안내를 사용합니다.

각 콘텐츠를 수정할 때는 해당 관리 화면을 사용합니다.

- **기술 스택 관리**에서 활용 사례와 추천 기술 순서를 지정합니다. 활용 사례를 지우면 소개 페이지에 기술명만 표시됩니다.
- **프로젝트 관리**에서 기획 단계·진행 중·진행 보류·개발 완료와 운영 여부를 따로 설정합니다. 프로젝트 요약과 한 줄 소개를 모두 비우면 홈, 목록, 상세에서 본문을 설정 길이까지 사용합니다. 기존에 입력된 요약이나 소개는 유지합니다. 본문도 없으면 검색 설명을 사용합니다. 대표 프로젝트는 표시 순서가 작을수록 먼저 나옵니다. 예전 GIF 표지 파일명은 현재 공개 표지와 일치할 때만 연결됩니다.
- **블로그 관리**에서 추천 글 순서와 본문 첫 제목 처리 방식을 지정합니다. 제목을 화면에서 숨겨도 원문은 보존됩니다. 블로그 추천 글 개수를 0으로 설정하면 목록 상단의 추천 영역이 숨겨집니다.

- **사이트 설정 → 연락처**에서 공개 이메일·전화번호·주소를 편집합니다. **소셜 미디어**에서 추가와 수정, 공개 전환, 삭제는 링크별로 바로 저장됩니다. 이전 프로필 열은 사용하지 않습니다.
- **블로그·프로젝트 편집**에서 검색용 제목과 설명을 비워 두면 제목과 요약을 따릅니다. 화면 제목은 유지됩니다. **사이트 설정**에서 섹션을 끄면 공개 목록이 비고, 글과 프로젝트의 상세·조회수 경로는 404가 됩니다. 다시 켜면 기존 발행 상태를 따릅니다.
- 서로 다른 화면 문구는 병합합니다. 같은 문구나 같은 설정을 다른 탭에서 먼저 저장했다면 입력을 복사하고 새로고침해 최신 값에 반영하세요. 한 요청에서 충돌이 나면 해당 요청의 다른 항목도 저장되지 않습니다.

서버의 `016_managed_content.ts`까지 적용한 환경에서 백업과 복원을 확인한 뒤 `017_public_controls.ts`를 적용합니다. 새 API와 웹을 같은 릴리스에 반영합니다. API 저장소의 `docs/RELEASE-017.md`에 순서와 복구 절차가 있습니다.

### 홈에 표시할 오픈소스 기여 선택

1. **오픈소스 기여 관리 → 홈 표시 설정**을 엽니다. 처음 저장하기 전에는 최근 등록한 PR이 최대 3개까지 표시됩니다.
2. 표시 개수를 1~20개 사이에서 정하고 대표 PR을 원하는 순서대로 고릅니다. 개수를 줄일 때는 뒤쪽 선택을 먼저 비웁니다. 이미 선택한 항목을 다른 순위에서 고르면 두 항목의 자리가 바뀝니다. 비운 자리는 건너뜁니다.
3. GitHub 저장소의 **Pull requests** 탭에서 `is:pr author:계정명`으로 검색한 주소를 붙여 넣습니다. 미리보기에서 저장소와 작성자를 확인하고, 필요하면 버튼에 표시할 프로젝트명을 입력합니다.
4. **설정 저장**을 누르면 선택이 고정됩니다. 이후 PR을 추가하거나 삭제해도 빈자리를 자동으로 채우지 않습니다.

대표 PR을 모두 해제하면 전체 링크만 남고, 주소까지 비우면 홈의 기여 섹션을 숨깁니다. 전체 링크는 방문자가 클릭할 때 GitHub에서 열립니다. 새 PR을 일일이 등록할 필요가 없으며, 대표 PR의 설명과 상태는 관리자가 직접 갱신합니다.

## 🧩 컴포넌트 시스템

### **재사용 가능한 컴포넌트**

#### **Header 컴포넌트**

```typescript
// 네비게이션, 다크모드 토글, 모바일 메뉴
<Header />
```

#### **Footer 컴포넌트**

```typescript
// 소셜 링크, 저작권 정보
<Footer />
```

#### **LazyImage 컴포넌트**

```typescript
// 지연 로딩 이미지
<LazyImage src="/image.jpg" alt="설명" width={800} height={600} />
```

#### **Pagination 컴포넌트**

```typescript
// 페이지네이션
<Pagination currentPage={1} totalPages={10} onPageChange={handlePageChange} />
```

### **관리자 전용 컴포넌트**

#### **AuthGuard 컴포넌트**

```typescript
// 인증 확인 및 리다이렉트
<AuthGuard>
  <AdminContent />
</AuthGuard>
```

#### **ConfirmModal 컴포넌트**

```typescript
// 확인 모달
<ConfirmModal
  isOpen={isModalOpen}
  onConfirm={handleConfirm}
  onCancel={handleCancel}
  title="정말 삭제하시겠습니까?"
/>
```

## 🔌 API 통합

### **API 클라이언트 설정**

```typescript
// src/lib/api-config.ts
import { getClientApiBaseUrl, getServerApiBaseUrl } from "@/lib/api-config";
import { blogApi, projectApi } from "@/lib/api";

const clientApiUrl = getClientApiBaseUrl();
const serverApiUrl = getServerApiBaseUrl();

// 사용 예시
const blogPosts = await blogApi.getPosts();
const projects = await projectApi.getProjects();
```

### **API 훅 사용**

```typescript
// Custom Hook 사용
const { data: posts, loading, error } = useApi("blog/posts");
const { login, logout, user } = useAuth();
```

### **타입 안전성**

```typescript
// TypeScript 타입 정의
interface BlogPost {
  id: number;
  title: string;
  content: string;
  slug: string;
  is_published: boolean;
  created_at: string;
}
```

## ⚡ 성능 최적화

### **관리자 이미지 등록**

프로젝트와 블로그의 이미지 영역, 개인 정보, 사이트 콘텐츠와 사이트 설정에서 파일 선택, 드롭, 이미지 붙여넣기, 외부 HTTPS 주소 입력을 지원합니다. 기본 형식은 JPEG, PNG, WebP, GIF이며 파일당 기본값은 20MiB입니다. 사이트 설정에서 형식과 용량을 변경하면 새 파일과 외부 이미지에 적용됩니다. 본문에서 여러 파일을 선택하면 한 번에 최대 3개씩 업로드합니다. 오류가 난 파일만 재시도하거나 제외한 뒤 저장할 수 있습니다. 외부 주소는 저장할 때 가져옵니다. 저장한 뒤에는 자체 이미지 주소를 확인하고 복사할 수 있습니다.

### **이미지 제공 및 배포**

- 관리 이미지는 `/api/media/`가 매 요청마다 공개 여부와 해시를 확인합니다. 웹과 API가 같은 원본 폴더를 읽어야 합니다. 별도 환경에서는 두 프로세스에 `PORTFOLIO_MEDIA_ROOT`를 같은 절대 경로로 설정합니다. 자세한 DB 및 FFmpeg 설정은 API 저장소의 원본 이미지 보관 항목을 참조하세요.
- 목록에서 가벼운 미리보기를 사용합니다. 상세 화면의 움직이는 GIF는 회선 상태에 따라 원본 또는 무음 반복 동영상을 요청합니다. 재생 오류가 나면 원본을 표시하고, 브라우저가 자동 재생을 차단하면 재생 버튼을 제공합니다.
- 배포용 빌드에서는 `npm run build` 직후 `npm run prepare:images`로 두 가지 홈 테마의 정적 이미지를 준비합니다. 새 빌드의 빈 최적화 캐시에서 실행합니다. 실행 중인 서버의 캐시를 배포 파일에 포함하지 않습니다. 외부 표지를 다시 내려받을 필요가 없습니다.

### **코드 스플리팅**

```typescript
// 동적 import로 코드 스플리팅
const AdminDashboard = dynamic(() => import("@/components/AdminDashboard"), {
  loading: () => <LoadingSpinner />,
  ssr: false,
});
```

### **번들 최적화**

```typescript
// next.config.ts - 웹팩 최적화
webpack: (config) => {
  config.optimization.splitChunks = {
    chunks: "all",
    cacheGroups: {
      vendor: {
        test: /[\\/]node_modules[\\/]/,
        name: "vendors",
        priority: 10,
      },
    },
  };
  return config;
};
```

## 🔍 SEO 최적화

### **메타데이터 설정**

```typescript
// app/layout.tsx
export const metadata: Metadata = {
  title: "포트폴리오 | 웹 개발자",
  description: "웹 개발자 포트폴리오입니다.",
  keywords: "개발자,포트폴리오,웹개발",
  openGraph: {
    title: "승우 포트폴리오",
    description: "웹 개발자 포트폴리오",
    images: ["/og-image.svg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "승우 포트폴리오",
    description: "웹 개발자 포트폴리오",
  },
};
```

### **동적 메타데이터**

```typescript
// app/blog/[slug]/page.tsx
export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}) {
  const post = await getBlogPost(params.slug);

  return {
    title: post.title,
    description: post.excerpt,
    openGraph: {
      title: post.title,
      description: post.excerpt,
      images: [post.featured_image],
    },
  };
}
```

### **사이트맵 생성**

```typescript
// app/sitemap.ts
export default async function sitemap() {
  const posts = await getBlogPosts();
  const projects = await getProjects();

  return [
    {
      url: "https://noonday.io",
      lastModified: new Date(),
    },
    ...posts.map((post) => ({
      url: `https://noonday.io/blog/${post.slug}`,
      lastModified: new Date(post.updated_at),
    })),
    ...projects.map((project) => ({
      url: `https://noonday.io/projects/${project.slug}`,
      lastModified: new Date(project.updated_at),
    })),
  ];
}
```

## 🚀 배포

### **Next 서버 배포**

OCI에서는 하나의 빌드 디렉터리에서 두 Next.js 워커가 `127.0.0.1:3100`을 공유합니다. 릴리스의 `backend/scripts/cluster.cjs`가 두 워커를 관리합니다. 워커마다 증분 캐시가 따로 남지 않도록 `cacheMaxMemorySize`를 0으로 설정합니다. 공유 요청 제한과 중복 처리는 API에서 관리합니다.

두 워커는 [서버 전용 공개 콘텐츠 캐시](src/lib/public-content-cache.ts)를 통해 공개 글과 프로젝트의 목록·상세, 인기 태그, 공개 설정·프로필·기여·기술·경력·관심사를 공유합니다. `PORTFOLIO_WORKERS=2`이면 로컬 Valkey의 `127.0.0.1:6379`에 연결하며 `PORTFOLIO_VALKEY_PORT`로 포트를 지정할 수 있습니다. 격리 미리보기에서는 공유 캐시를 끕니다.

- 성공한 공개 JSON만 `portfolio:v1:web:*`에 항목당 256KiB 이하, 최대 60초 동안 보관합니다. HTML, 관리자·문의·인증 요청, 직접 전달한 검색어, 점검·오류·대체 API 응답은 저장하지 않습니다. 원본 요청은 `no-store`로 처리합니다.
- 관리자 저장을 시작하면 API가 공유 버전 `portfolio:v1:cache:revision`을 올립니다. 저장 중에는 캐시를 우회하고 완료 뒤에는 새 버전만 읽습니다. 이전 버전에서 시작된 조회는 최신 항목을 덮어쓸 수 없습니다. 이미 열린 화면은 다시 요청할 때 변경을 확인합니다.
- Valkey 연결이나 명령이 250ms를 넘기면 원본 API를 조회하고 2초 뒤부터 다시 연결을 시도합니다.

`redis-server`를 PATH에 추가하거나 `VALKEY_SERVER`에 `valkey-server` 경로를 지정한 뒤 `npm run test:valkey`를 실행합니다. 두 프로세스와 별도의 임시 저장소로 공유·비공개 전환·장애 처리를 검사합니다.

로컬에서 `npm run isolated:build`를 마친 뒤 `PORTFOLIO_CLUSTER_LAUNCHER="$PWD/../portfolio-server/scripts/cluster.cjs" npm run isolated:check`로 같은 실행기를 사용해 브라우저 검사를 할 수 있습니다.

OCI 배포에 [GitHub Actions](.github/workflows/portfolio-release.yml)를 사용합니다. PR에서는 린트, 테스트와 격리 빌드를 실행합니다. `main` 변경 시 [공통 워크플로](https://github.com/seungwoo505/Portfolio2/blob/main/.github/workflows/portfolio-release.yml)가 웹과 API를 함께 검증합니다. 저장소 변수 `PORTFOLIO_AUTO_DEPLOY`가 `true`이면 검증한 두 커밋을 한 릴리스로 배포합니다. 서버 초기화와 운영 설정은 Portfolio2 작업 폴더의 `deploy/ansible/README.md`를 따릅니다.

```bash
# 빌드
npm run build

# Next 서버 실행
npm run start -- --hostname 127.0.0.1 --port 3100

# Nginx 등 리버스 프록시에서 Next 서버와 API 서버로 프록시
```

아래는 웹 요청을 내부 Next.js 서버로, API 요청을 Express 서버로 전달하는 Nginx 예시입니다.

```nginx
server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name noonday.io;

    location / {
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name api.noonday.io;

    location / {
        proxy_pass http://127.0.0.1:3333;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### **Vercel 배포**

```bash
# Vercel CLI 설치
npm i -g vercel

# 배포
vercel

# 환경 변수 설정
vercel env add NEXT_PUBLIC_API_URL
vercel env add INTERNAL_API_URL
```

### **Docker 배포**

프로젝트 루트에서 `.nvmrc`의 버전을 빌드 인자로 전달하면 의존성 설치, 빌드, 실행 단계가 같은 Node.js 이미지를 사용합니다.

```bash
docker build --build-arg NODE_VERSION="$(cat .nvmrc)" -t portfolio-next .
```

```dockerfile
# Dockerfile
ARG NODE_VERSION
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package*.json ./
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY package*.json ./
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package*.json ./
COPY --from=deps /app/node_modules ./node_modules
EXPOSE 3000
CMD ["npm", "run", "start"]
```

## 👨‍💻 개발 가이드

### **개발 환경 설정**

```bash
# ESLint 실행
npm run lint

# 프로덕션 빌드 검증
npm run build
```

### **컴포넌트 개발**

```typescript
// 새 컴포넌트 생성 시
// 1. TypeScript 인터페이스 정의
interface ComponentProps {
  title: string;
  children: React.ReactNode;
}

// 2. 컴포넌트 구현
export default function Component({ title, children }: ComponentProps) {
  return (
    <div className="component-container">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
```

### **API 통합**

```typescript
// 새 API 엔드포인트 추가 시
// 1. 타입 정의 (types/ 디렉토리)
interface NewDataType {
  id: number;
  name: string;
}

// 2. API 클라이언트 메서드 추가 (lib/api.ts)
class ApiClient {
  async getNewData(): Promise<ApiResponse<NewDataType[]>> {
    return this.request<NewDataType[]>("/new-endpoint");
  }
}

// 3. Custom Hook 생성 (hooks/ 디렉토리)
export function useNewData() {
  return useApi<NewDataType[]>("new-endpoint");
}
```

### **성능 모니터링**

```typescript
// Core Web Vitals 측정
import { getCLS, getFID, getFCP, getLCP, getTTFB } from "web-vitals";

function sendToAnalytics(metric: any) {
  // Google Analytics 또는 다른 분석 도구로 전송
  gtag("event", metric.name, {
    value: Math.round(metric.value),
    event_category: "Web Vitals",
  });
}

getCLS(sendToAnalytics);
getFID(sendToAnalytics);
getFCP(sendToAnalytics);
getLCP(sendToAnalytics);
getTTFB(sendToAnalytics);
```

## 🔧 문제 해결

### **일반적인 문제들**

#### **1. 빌드 에러**

```bash
# node_modules 재설치
rm -rf node_modules package-lock.json
npm install

# 린트와 빌드 확인
npm run lint
npm run build
```

#### **2. 이미지 최적화 에러**

```typescript
// 외부 이미지 도메인을 최적화 대상으로 사용할 경우 next.config.ts에서 remotePatterns 설정
// 현재 프로젝트는 동적 이미지 URL 호환성을 위해 unoptimized 설정을 유지할 수 있습니다.
images: {
  remotePatterns: [
    { protocol: "https", hostname: "example.com" },
  ],
}
```

#### **3. API 연결 에러**

```typescript
// 환경 변수 확인
console.log(process.env.NEXT_PUBLIC_API_URL);
console.log(process.env.INTERNAL_API_URL);

// CORS 설정 확인 (백엔드)
```

## 📊 성능 지표

### **목표 지표**

- **LCP (Largest Contentful Paint)**: < 2.5초
- **FID (First Input Delay)**: < 100ms
- **CLS (Cumulative Layout Shift)**: < 0.1
- **FCP (First Contentful Paint)**: < 1.8초
- **TTFB (Time to First Byte)**: < 800ms

### **번들 크기**

- **초기 로드**: < 250KB (gzipped)
- **관리자 페이지**: < 500KB (gzipped)
- **이미지 최적화**: WebP/AVIF 포맷 사용

## 📞 지원

- **이메일**: seungwoo505@naver.com
- **이슈 트래커**: GitHub Issues

---

**⭐ 이 프로젝트가 도움이 되었다면 스타를 눌러주세요!**

---

## 📚 추가 문서

- [🔧 백엔드 문서](https://github.com/seungwoo505/Portfolio2/blob/main/portfolio-server/README.md)
- [🔐 관리자 가이드](https://github.com/seungwoo505/Portfolio2/blob/main/portfolio-server/ADMIN_GUIDE.md)
- [🚀 배포 가이드](https://github.com/seungwoo505/Portfolio2/blob/main/portfolio-server/DEPLOYMENT_GUIDE.md)

## 🔄 버전 히스토리

- **v2.1.0** - Next.js 15 업그레이드, 성능 최적화
- **v2.0.0** - 관리자 대시보드, TypeScript 전환
- **v1.0.0** - 기본 포트폴리오 사이트
