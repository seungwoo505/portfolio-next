import type { AdminSettingsMap, ApiResponse } from '@/types';
import { displayNumbers, displayOptions, type DisplayNumber, type DisplayOptions } from '@/lib/display-options';
import { settingFields, settingDescriptions } from '@/lib/setting-descriptions';
import { publicAsset } from '@/lib/public-settings';
import {
  copyTokens, validCopyTokens, defaultCopy, defaultFooter, defaultHeader, limitMinimum, pageCopy, readLayout, readLimit, requiredText, safeDestination,
  type CopyKey, type HomeLayout, type MenuItem, type PageCopy, type TechnologyAlias,
} from '@/lib/site-content';

export const sections = {
  home: '홈', about: '소개·브랜드', lists: '프로젝트·블로그', sharing: '검색·공유 이미지', messages: '화면 안내', settings: '공개 설정 화면', contact: '연락처',
  navigation: '메뉴·푸터', aliases: '기술 별칭', mail: '문의 메일', ai: 'AI 작성 도구',
};
export type Panel = keyof typeof sections;

export const settingsFields: CopyKey[] = [
  'settingsLabel', 'settingsTitle', 'settingsMeta', 'settingsIntro',
  'settingsInfo', 'settingsContact', 'settingsDesign', 'settingsFeatures',
  'settingsUnset', 'settingsOn', 'settingsOff', 'settingsLoadFailure',
  'settingsReload', 'settingsEmpty', 'settingsNote',
];

export const messageFields: { title: string; fields: CopyKey[] }[] = [
  { title: '필터와 페이지 이동', fields: [
    'filtersLabel', 'filtersOpen', 'filtersClose', 'filtersSelection',
    'filtersCount', 'filtersSelectedLabel', 'filterAll', 'listSort',
    'pageUnit', 'pageNavigation',
  ] },
  { title: '블로그 목록과 검색', fields: [
    'blogAll', 'blogItem', 'blogUnit', 'blogRange',
    'blogFilters', 'blogSearchLabel', 'blogSortLabel', 'blogTagsLabel',
    'blogListLabel', 'blogLoading',
  ] },
  { title: '프로젝트 목록과 검색', fields: [
    'projectsAll', 'projectsItem', 'projectsUnit', 'projectsRange',
    'projectsFilters', 'projectsSearchLabel', 'projectsSortLabel', 'projectsTechLabel',
    'projectsListLabel', 'projectsLoading', 'projectsCoverAction',
  ] },
  { title: '목차와 상세 페이지', fields: [
    'tocTitle', 'tocCount', 'tocLabel', 'breadcrumbLabel',
    'blogBodyLabel', 'blogBodyLoading', 'blogDetailLoading', 'projectDetailLoading',
    'projectTagsLabel', 'projectBodyLabel', 'projectBodyLoading',
  ] },
  { title: '홈 조회와 기술 분류', fields: [
    'homeProfileFailure', 'homeBlogFailure', 'homeProjectsFailure', 'homeSkillsFailure',
    'homePrFailure', 'homeFailure', 'homeLoading', 'homeSkillsAll',
    'homeSkillsCategory', 'skillOther', 'profileAlt', 'newTab',
  ] },
  { title: '오픈소스 기여', fields: [
    'prOpen', 'prMerged', 'prClosed', 'prListLabel',
    'prLinkLabel', 'prNewTab',
  ] },
  { title: '경력 유형과 기간', fields: [
    'experienceWork', 'experienceEducation', 'experienceVolunteer', 'experienceCertification',
    'experienceProject', 'experienceOther', 'periodCurrent', 'periodEnded',
  ] },
  { title: '문의 입력 제한과 접수 상태', fields: [
    'contactLength', 'contactDuplicate', 'contactRateLimit', 'contactSuccessFallback',
  ] },
  { title: '정렬 항목과 페이지 이동', fields: ['sortPublished', 'sortCreated', 'sortRegistered', 'sortTitle', 'sortViews', 'sortOrder', 'listApply', 'listPrev', 'listNext'] },
  { title: '목록과 상세 표시', fields: ['breadcrumbHome', 'viewsLabel', 'registeredLabel', 'readingSuffix', 'tagSelection', 'techSelection', 'listLoading'] },
  { title: '목록과 소개 불러오기 실패', fields: ['listConnection', 'listBodyFailure', 'listMoreFailure', 'listFetchFailure', 'aboutExperienceFailure', 'aboutSkillsFailure', 'aboutInterestsFailure'] },
  { title: '상세 페이지 오류와 복구', fields: ['detailWait', 'detailFailed', 'detailHint', 'detailReload', 'detailRetryFailure', 'detailBlogBack', 'detailProjectBack', 'detailBlogFailure', 'detailProjectFailure', 'detailRetryHint', 'detailMissingHint'] },
  { title: '문의 입력과 오류', fields: ['contactOptional', 'contactMissingName', 'contactMissingEmail', 'contactMissingMessage', 'contactInvalidEmail', 'contactNetwork', 'contactFailure', 'contactChecking', 'contactUnavailable', 'contactCheckAgain'] },
  { title: '프로젝트 진행과 운영 상태', fields: ['projectStatus', 'projectOpsStatus', 'projectOngoing', 'projectCompleted', 'projectPlanned', 'projectPaused', 'projectOperating', 'projectGallery'] },
  { title: '댓글 입력과 처리', fields: ['blogCommentsAuthor', 'blogCommentsBody', 'blogCommentsRequired', 'blogCommentsFailure', 'blogCommentsSending', 'blogCommentsLoading', 'blogCommentsLoadError', 'blogCommentsMore'] },
  { title: '검색 결과와 빈 목록', fields: ['blogNoResults', 'projectsNoResults', 'listNoMatch', 'listFilterHint', 'listReset', 'blogEmpty', 'blogEmptyHint', 'projectsEmpty', 'projectsEmptyHint'] },
  { title: '페이지를 찾을 수 없을 때', fields: ['notFoundTitle', 'notFoundBlog', 'notFoundProject', 'notFoundHint', 'notFoundHome', 'notFoundBlogLink', 'notFoundProjectLink'] },
  { title: '오류 안내와 재시도', fields: ['blogListFailure', 'projectListFailure', 'listRetryHint', 'retryAction', 'bodyFailure', 'homeSettingsFailure', 'aboutFailure'] },
];

export const copyLabels = {
  ...Object.fromEntries(settingFields.map(field => [field, field.slice('setting_'.length)])) as typeof settingDescriptions,
  navSkip: '본문 이동 링크',
  navHome: '사이트 이름 뒤의 홈 링크 안내',
  navDesktop: '상단 메뉴 이름',
  navMobile: '모바일 메뉴 이름',
  navOpen: '모바일 메뉴 열기',
  navClose: '모바일 메뉴 닫기',
  navTheme: '테마 버튼 설명',
  navDark: '다크 모드 전환 안내',
  navLight: '라이트 모드 전환 안내',
  navFooter: '푸터 메뉴 이름',
  filtersLabel: '필터 버튼',
  filtersOpen: '열기 동작',
  filtersClose: '닫기 동작',
  filtersSelection: '이름이 없는 필터의 선택 수',
  filtersCount: '첫 필터 외 나머지 선택 수',
  filtersSelectedLabel: '선택 수 읽기 안내',
  filterAll: '모바일 전체 표시',
  listSort: '정렬 제목',
  pageUnit: '페이지 단위',
  pageNavigation: '쪽 이동 제목',
  blogAll: '모든 글 필터',
  blogItem: '목록 제목과 결과 이름',
  blogUnit: '글 개수 단위',
  blogRange: '목록 아래 표시 범위',
  blogFilters: '검색 및 필터 영역',
  blogSearchLabel: '검색 입력란 이름',
  blogSortLabel: '정렬 선택 안내',
  blogTagsLabel: '태그 필터 이름',
  blogListLabel: '목록 영역 이름',
  blogLoading: '목록을 읽는 중',
  projectsAll: '모든 프로젝트 필터',
  projectsItem: '목록 제목과 결과 이름',
  projectsUnit: '프로젝트 개수 단위',
  projectsRange: '목록 아래 표시 범위',
  projectsFilters: '검색 및 필터 영역',
  projectsSearchLabel: '검색 입력란 이름',
  projectsSortLabel: '정렬 선택 안내',
  projectsTechLabel: '기술 필터 이름',
  projectsListLabel: '목록 영역 이름',
  projectsLoading: '목록을 읽는 중',
  projectsCoverAction: '표지 링크 동작',
  tocTitle: '목차 제목',
  tocCount: '목차 항목 수',
  tocLabel: '목차 이동 안내',
  breadcrumbLabel: '현재 위치 안내',
  blogBodyLabel: '글 본문 이름',
  blogBodyLoading: '본문 조회 대기',
  blogDetailLoading: '글 조회 대기',
  projectDetailLoading: '프로젝트 조회 대기',
  projectTagsLabel: '기술과 태그 이름',
  projectBodyLabel: '프로젝트 본문 이름',
  projectBodyLoading: '프로젝트 본문 표시 대기',
  homeProfileFailure: '프로필 조회 실패',
  homeBlogFailure: '추천 글 조회 실패',
  homeProjectsFailure: '프로젝트 조회 실패',
  homeSkillsFailure: '기술 조회 실패',
  homePrFailure: '오픈소스 기여 조회 실패',
  homeFailure: '홈 오류 안내 제목',
  homeLoading: '홈 조회·재시도 대기 안내',
  homeSkillsAll: '기술 전체 버튼',
  homeSkillsCategory: '기술 분류 제목',
  skillOther: '기술 분류가 없는 경우',
  profileAlt: '프로필 이미지 설명',
  newTab: '새 창 링크 안내',
  prOpen: '열린 PR',
  prMerged: '병합한 PR',
  prClosed: '닫힌 PR',
  prListLabel: '기여 목록 이름',
  prLinkLabel: '기여 링크 안내',
  prNewTab: '전체 PR 링크 안내',
  experienceWork: '직장',
  experienceEducation: '교육',
  experienceVolunteer: '봉사활동',
  experienceCertification: '자격증',
  experienceProject: '프로젝트',
  experienceOther: '다른 유형',
  periodCurrent: '현재까지 진행 중',
  periodEnded: '종료일만 있는 경우',
  contactLength: '입력 길이 초과',
  contactDuplicate: '중복 접수',
  contactRateLimit: '접수 횟수 초과',
  contactSuccessFallback: '사이트 설정의 성공 문구가 비어 있을 때',
  settingsLabel: '상단 작은 제목',
  settingsTitle: '페이지 제목',
  settingsMeta: '검색 설명',
  settingsIntro: '소개',
  settingsInfo: '사이트 정보 제목',
  settingsContact: '연락처 제목',
  settingsDesign: '디자인 제목',
  settingsFeatures: '기능 제목',
  settingsUnset: '값 미입력',
  settingsOn: '켜진 상태',
  settingsOff: '꺼진 상태',
  settingsLoadFailure: '다른 페이지에서 이동 중 조회 실패',
  settingsReload: '새로고침',
  settingsEmpty: '빈 화면',
  settingsNote: '하단 안내',
  sortPublished: '글 발행일 기준',
  sortCreated: '글 생성일 기준',
  sortRegistered: '프로젝트 등록일 기준',
  sortTitle: '제목 기준',
  sortViews: '조회수 기준',
  sortOrder: '프로젝트 수동 순서',
  listApply: '조건 적용 버튼',
  listPrev: '이전 페이지',
  listNext: '다음 페이지',
  breadcrumbHome: '상세 경로의 홈',
  viewsLabel: '조회수 앞 문구',
  registeredLabel: '프로젝트 등록일',
  readingSuffix: '읽기 시간 뒤 문구',
  tagSelection: '태그 선택 안내',
  techSelection: '기술 선택 안내',
  listLoading: '목록 로딩',
  listConnection: '서버 연결 오류',
  listBodyFailure: '본문 검색 오류',
  listMoreFailure: '추가 목록 오류',
  listFetchFailure: '목록 조회 오류',
  aboutExperienceFailure: '경력 오류',
  aboutSkillsFailure: '기술 오류',
  aboutInterestsFailure: '관심사 오류',
  detailWait: '상단 안내',
  detailFailed: '상세 오류 제목',
  detailHint: '상세 오류 안내',
  detailReload: '재시도 중 버튼',
  detailRetryFailure: '재시도 실패',
  detailBlogBack: '글 목록 복귀',
  detailProjectBack: '프로젝트 목록 복귀',
  detailBlogFailure: '글 조회 오류',
  detailProjectFailure: '프로젝트 조회 오류',
  detailRetryHint: '다시 열기 안내',
  detailMissingHint: '주소 확인 안내',
  contactOptional: '선택 사항 표시',
  contactMissingName: '이름 누락',
  contactMissingEmail: '이메일 누락',
  contactMissingMessage: '내용 누락',
  contactInvalidEmail: '이메일 형식 안내',
  contactNetwork: '연결 실패 기본 안내',
  contactFailure: '전송 실패 기본 안내',
  contactChecking: '접수 상태 확인 중',
  contactUnavailable: '접수 상태 확인 실패',
  contactCheckAgain: '접수 상태 재확인 버튼',
  projectStatus: '개발 상태 제목',
  projectOpsStatus: '운영 상태 제목',
  projectOngoing: '개발 중',
  projectCompleted: '개발 완료',
  projectPlanned: '기획',
  projectPaused: '보류',
  projectOperating: '운영 중',
  projectGallery: '이미지 모음 이름',
  blogCommentsAuthor: '작성자 입력란',
  blogCommentsBody: '본문 입력란',
  blogCommentsRequired: '필수 입력 안내',
  blogCommentsFailure: '전송 실패 기본 안내',
  blogCommentsSending: '전송 대기',
  blogCommentsLoading: '조회 대기',
  blogCommentsLoadError: '조회 실패 기본 안내',
  blogCommentsMore: '더 보기',
  blogNoResults: '글 검색 결과 없음',
  projectsNoResults: '프로젝트 검색 결과 없음',
  listNoMatch: '검색 안내',
  listFilterHint: '필터 안내',
  listReset: '조건 초기화 버튼',
  blogEmpty: '빈 블로그 제목',
  blogEmptyHint: '빈 블로그 안내',
  projectsEmpty: '빈 프로젝트 목록 제목',
  projectsEmptyHint: '빈 프로젝트 목록 안내',
  notFoundTitle: '페이지 없음',
  notFoundBlog: '글 없음',
  notFoundProject: '프로젝트 없음',
  notFoundHint: '페이지 이동 안내',
  notFoundHome: '홈으로 이동',
  notFoundBlogLink: '블로그로 이동',
  notFoundProjectLink: '프로젝트로 이동',
  blogListFailure: '글 목록 오류',
  projectListFailure: '프로젝트 목록 오류',
  listRetryHint: '목록 재시도 안내',
  retryAction: '재시도 버튼',
  bodyFailure: '상세 본문 오류',
  homeSettingsFailure: '홈 설정 오류',
  aboutFailure: '소개 조회 오류',
  heroName: '이름', heroRole: '직무', heroDescription: '한 줄 소개',
  heroPrimaryLabel: '첫 번째 버튼 문구', heroPrimaryUrl: '첫 번째 버튼 주소',
  heroSecondaryLabel: '두 번째 버튼 문구', heroSecondaryUrl: '두 번째 버튼 주소',
  heroProject: '프로젝트 이동', heroAbout: '소개 이동', heroGithub: 'GitHub 이동',
  heroContributions: '기여 이동', heroContact: '연락처 이동',
  homeProjectsTitle: '섹션 제목', homeProjectsDescription: '소개 문구', homeProjectsLink: '목록 버튼',
  homePrTitle: '섹션 제목', homePrDescription: '소개 문구', homePrLink: '전체 PR 링크 문구',
  homeSkillsTitle: '섹션 제목', homeSkillsDescription: '소개 문구', homeSkillsLink: '활용 사례 버튼',
  homeBlogTitle: '섹션 제목', homeBlogDescription: '소개 문구', homeBlogLink: '목록 버튼', readPost: '글 읽기 버튼',
  homeContactTitle: '제목', homeContactDescription: '안내 문구', homeContactLink: '버튼 문구', homeContactUrl: '버튼 주소',
  siteName: '사이트 기본 이름', headerName: '상단 기본 이름', brandName: '브랜드 이름', brandHeading: '이름 설명 제목',
  brandStory: '이름에 담긴 뜻', brandLink: '푸터의 이름 설명 링크',
  aboutTitle: '소개 제목', aboutResume: '이력서 버튼', aboutStory: '소개 본문', aboutExperience: '경력',
  aboutSkills: '기술', aboutInterests: '관심사', aboutTechnical: '기술 관심사', aboutPersonal: '개인 관심사',
  aboutContactTitle: '제목', aboutContactDescription: '안내 문구', aboutContactLink: '연락 버튼',
  aboutContactUrl: '연락 버튼 주소', aboutProjectsLink: '프로젝트 버튼',
  projectsTitle: '목록 제목', projectsIntro: '소개 문구', projectsSearch: '검색창 안내', projectsMeta: '검색 결과 설명',
  projectsContactLabel: '작은 제목', projectsContactTitle: '제목', projectsContactDescription: '안내 문구',
  projectsContactLink: '연락 버튼', projectsContactUrl: '연락 버튼 주소', projectsGithub: 'GitHub 버튼',
  projectFeatured: '대표 프로젝트 표시', projectAction: '상세 보기 버튼', projectLink: '카드의 프로젝트 링크',
  projectSource: '카드의 저장소 링크', projectDemo: '상세 페이지의 프로젝트 링크', projectRepository: '상세 페이지의 저장소 링크',
  projectIntroTitle: '상세 소개 제목', projectPeriod: '기본 기간 표시명', projectBack: '목록으로 돌아가기', projectRelated: '블로그 이동',
  blogTitle: '목록 제목', blogIntro: '소개 문구', blogSearch: '검색창 안내', blogFeatured: '추천 영역 제목',
  blogCommentsTitle: '댓글 제목', blogCommentsGuide: '댓글 작성 안내', blogCommentsPlaceholder: '입력 안내',
  blogCommentsSubmit: '등록 버튼', blogCommentsNotice: '접수 안내', blogCommentsEmpty: '댓글이 없을 때',
  blogMetaTitle: '검색 결과 제목', blogMeta: '검색 결과 설명', rssTitle: 'RSS 제목 (비우면 사이트 이름)', rssDescription: 'RSS 설명 (미설정 시 사이트 설명)',
  blogBack: '목록으로 돌아가기', blogRelated: '프로젝트 이동',
  contactLabel: '작은 제목', contactTitle: '페이지 제목', contactForm: '문의 폼 제목',
  contactGuideTitle: '안내 제목', contactGuide: '안내 문구', contactReceipt: '사본 발송 안내',
  contactDisabled: '접수 중지 제목', contactDisabledDescription: '접수 중지 안내',
  contactAlternative: '대체 연락처 안내', contactAbout: '소개 페이지 링크', contactRequired: '필수 입력 안내', contactHours: '연락 가능 시간 제목',
  contactName: '이름 입력란', contactEmail: '이메일', contactSubject: '제목 입력란', contactMessage: '메시지 입력란',
  contactPhone: '전화번호', contactAddress: '주소', contactPending: '전송 중 문구', contactSent: '접수 완료 문구', contactRetry: '재전송 문구',
  footerName: '푸터 이름', footerDescription: '푸터 소개', footerSocial: '소셜 링크 제목',
  footerAdmin: '관리자 링크 문구', footerCopyright: '저작권자 이름',
  maintenanceLabel: '작은 제목', maintenanceTitle: '점검 제목', maintenanceDescription: '점검 안내',
} satisfies Record<CopyKey, string>;

interface MailOptions {
  enabled: boolean;
  visitorEnabled: boolean;
  ownerEnabled: boolean;
  sender: string;
  senderName: string;
  noSubject: string;
  owner: string;
  visitorSubject: string;
  visitorBody: string;
  ownerSubject: string;
  ownerBody: string;
}

interface AiOptions {
  summaryPrompt: string;
  keywordPrompt: string;
  summaryLength: number;
  keywordCount: number;
  model: string;
  techTerms: string[];
  priorityKeywords: string[];
  fallbackKeywords: string[];
}

export interface EditorDefaults {
  providerConfigured: boolean;
  mail_settings: MailOptions;
  ai_settings: AiOptions;
  keywordCeiling: number;
}

export interface Draft {
  display_options: DisplayOptions;
  page_content: PageCopy;
  home_layout: HomeLayout;
  home_project_limit: number;
  home_post_limit: number;
  blog_featured_limit: number;
  home_technology_limit: number;
  blog_tag_limit: number;
  hero_image_light: string;
  hero_image_dark: string;
  header_links: MenuItem[];
  footer_links: MenuItem[];
  technology_aliases: TechnologyAlias[];
  mail_settings: MailOptions;
  ai_settings: AiOptions;
}

export type SetField = <K extends keyof Draft>(key: K, value: Draft[K]) => void;
export type EditorResponse = ApiResponse<AdminSettingsMap> & { defaults?: EditorDefaults };

export function readDraft(data: AdminSettingsMap, defaults: EditorDefaults): Draft {
  const values = Object.fromEntries(Object.entries(data).map(([key, entry]) => [key, entry.value])) as Partial<Draft>;
  const mail = { ...defaults.mail_settings, ...values.mail_settings };
  return {
    display_options: displayOptions(values.display_options),
    page_content: pageCopy(values),
    home_layout: readLayout(values.home_layout),
    home_project_limit: readLimit('home_project_limit', values.home_project_limit),
    home_post_limit: readLimit('home_post_limit', values.home_post_limit),
    home_technology_limit: readLimit('home_technology_limit', values.home_technology_limit),
    blog_tag_limit: readLimit('blog_tag_limit', values.blog_tag_limit),
    blog_featured_limit: readLimit('blog_featured_limit', values.blog_featured_limit),
    hero_image_light: publicAsset(values.hero_image_light) ?? '',
    hero_image_dark: publicAsset(values.hero_image_dark) ?? '',
    header_links: Array.isArray(values.header_links) ? values.header_links : defaultHeader,
    footer_links: Array.isArray(values.footer_links) ? values.footer_links : defaultFooter,
    technology_aliases: Array.isArray(values.technology_aliases) ? values.technology_aliases : [],
    mail_settings: {
      ...mail,
      visitorEnabled: mail.enabled && mail.visitorEnabled !== false,
      ownerEnabled: mail.enabled && mail.ownerEnabled !== false,
    },
    ai_settings: { ...defaults.ai_settings, ...values.ai_settings },
  };
}

const settingLabels = {
  display_options: '목록과 상세 표시',
  page_content: '공개 페이지 문구', home_layout: '홈 표시 순서', hero_image_dark: '다크 모드 홈 이미지',
  hero_image_light: '라이트 모드 홈 이미지', home_post_limit: '홈 추천 글 개수', home_project_limit: '홈 대표 프로젝트 개수',
  home_technology_limit: '홈 프로젝트당 기술 개수', blog_tag_limit: '블로그 글당 태그 개수',
  blog_featured_limit: '블로그 추천 글 개수', header_links: '상단 메뉴', footer_links: '푸터 메뉴',
  technology_aliases: '프로젝트 기술 별칭', mail_settings: '문의 메일 설정', ai_settings: 'AI 작성 도구 설정',
};

const keys = Object.keys(settingLabels) as (keyof Draft)[];
export const copyKeys = Object.keys(defaultCopy) as CopyKey[];
const different = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);

export function changedSettings(draft: Draft, previous: Draft) {
  return keys.filter(key => different(draft[key], previous[key]));
}

export type Revisions = Record<string, string | null>;

function changedCopy(copy: PageCopy) {
  return Object.fromEntries(copyKeys.filter(field => copy[field] !== defaultCopy[field]).map(field => [field, copy[field]]));
}

export function serializeDraft(draft: Draft, previous: Draft, revisions?: Revisions) {
  return Object.fromEntries(changedSettings(draft, previous).map(key => {
    const value = key === 'page_content' ? changedCopy(draft.page_content) : draft[key];
    const guard = key === 'page_content' ? { base: changedCopy(previous.page_content) }
      : revisions ? { revision: revisions[key] ?? null } : {};
    const type = typeof value === 'number' ? 'number' : typeof value === 'string' ? 'string' : 'json';
    return [key, { ...guard, value, type, description: settingLabels[key], is_public: key !== 'mail_settings' && key !== 'ai_settings' }];
  }));
}

function groupOf(key: CopyKey): Panel {
  if (key.startsWith('setting_') || settingsFields.includes(key)) return 'settings';
  if (messageFields.some(group => group.fields.includes(key))) return 'messages';
  if (/^(hero|home)/.test(key)) return 'home';
  if (/^(projects?|blog|rss|read)/.test(key)) return 'lists';
  if (key.startsWith('contact')) return 'contact';
  if (key.startsWith('footer') || key.startsWith('nav')) return 'navigation';
  return 'about';
}

function validNumber(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function validateDraft(draft: Draft, defaults: EditorDefaults): [Panel, string] | undefined {
  const display = displayOptions(draft.display_options);
  for (const key of Object.keys(display) as (keyof DisplayOptions)[]) {
    if (display[key] === draft.display_options[key]) continue;
    const panel = key.startsWith('og') || key === 'seoLength' ? 'sharing' : 'lists';
    if (Object.hasOwn(displayNumbers, key)) {
      const [label, min, max] = displayNumbers[key as DisplayNumber];
      return [panel, `${label} 항목에 ${min}~${max} 사이의 정수를 입력해 주세요.`];
    }
    return [panel, '표시 설정과 색상을 확인해 주세요.'];
  }
  if (!draft.home_layout.some(section => section.visible)) return ['home', '홈 섹션을 한 개 이상 표시해 주세요.'];
  for (const key of ['home_project_limit', 'home_post_limit', 'home_technology_limit', 'blog_featured_limit', 'blog_tag_limit'] as const) {
    const min = limitMinimum(key);
    if (!validNumber(draft[key], min, 50)) return [key.startsWith('home_') ? 'home' : 'lists', settingLabels[key] + '를 ' + min + '~50 사이의 정수로 지정해 주세요.'];
  }
  for (const value of [draft.hero_image_light, draft.hero_image_dark]) {
    if (value && (!publicAsset(value) || !safeDestination(value))) return ['home', '홈 이미지는 사이트 내 경로나 HTTPS 주소를 입력해 주세요.'];
  }
  for (const key of copyKeys) {
    const value = draft.page_content[key].trim();
    if (!value && requiredText.has(key)) return [groupOf(key), copyLabels[key] + ' 항목은 필수입니다.'];
    if (!validCopyTokens(key, value)) return [groupOf(key), `${copyLabels[key]}에 ${copyTokens(key).join(', ')} 표기를 한 번씩 넣어 주세요.`];
    if (key.endsWith('Url') && value && !safeDestination(value)) return [groupOf(key), copyLabels[key] + '에 /로 시작하는 경로나 HTTPS 주소를 입력해 주세요.'];
  }
  for (const items of [draft.header_links, draft.footer_links]) {
    if (items.some(row => !row.label.trim() || !safeDestination(row.href)) || new Set(items.map(item => item.href)).size !== items.length) {
      return ['navigation', '메뉴 이름과 주소를 모두 입력하고 같은 메뉴 안의 주소가 겹치지 않는지 확인해 주세요.'];
    }
  }
  const sources = new Set(draft.technology_aliases.map(row => row.from.trim().toLowerCase()));
  if (sources.size !== draft.technology_aliases.length || draft.technology_aliases.some(
    row => !row.from.trim() || !row.to.trim() || sources.has(row.to.trim().toLowerCase()))) {
    return ['aliases', '이전 이름이 중복되거나 현재 이름과 겹치지 않도록 두 이름을 모두 입력해 주세요.'];
  }
  const mail = draft.mail_settings;
  if (!mail.senderName.trim() || [mail.owner, mail.sender].some(address =>
    (mail.enabled || address) && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(address))) {
    return ['mail', '발신자 이름과 이메일 주소를 확인해 주세요.'];
  }
  if (!mail.noSubject.trim() || /[{}\r\n]/.test(mail.noSubject)) return ['mail', '제목이 없을 때 사용할 문구를 한 줄로 입력해 주세요.'];
  for (const field of ['visitorSubject', 'visitorBody', 'ownerSubject', 'ownerBody'] as const) {
    const template = mail[field];
    if (!template.trim() || /[{}]/.test(template.replace(/\{\{(name|email|subject|message|id)\}\}/g, '')) ||
        (field.endsWith('Subject') && /[\r\n]|\{\{message\}\}/.test(template))) {
      return ['mail', '제목과 본문을 모두 입력하고 치환 항목을 확인해 주세요. 제목에는 문의 본문을 넣을 수 없습니다.'];
    }
  }
  const ai = draft.ai_settings;
  if (!validNumber(ai.summaryLength, 30, 500) || !validNumber(ai.keywordCount, 1, defaults.keywordCeiling)) {
    return ['ai', '요약 길이와 키워드 수를 허용 범위 내의 정수로 입력해 주세요.'];
  }
  for (const prompt of [ai.summaryPrompt, ai.keywordPrompt]) {
    if (!prompt?.trim() || prompt.length > 2000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(prompt)) {
      return ['ai', '요약과 키워드 지침을 각각 1~2,000자로 입력해 주세요.'];
    }
  }
  if (ai.model && !/^[a-zA-Z0-9][\w.:-]{0,99}$/.test(ai.model)) return ['ai', '모델 식별자 형식을 확인해 주세요.'];
  if (ai.priorityKeywords.length > 100 || ai.priorityKeywords.some(item => item.length > 40)) {
    return ['ai', '우선 단어는 40자씩 100개까지 입력할 수 있습니다.'];
  }
  if (ai.techTerms.length > 200 || ai.techTerms.some(item => item.length > 80) ||
    ai.fallbackKeywords.length > 20 || ai.fallbackKeywords.some(item => item.length > 20)) {
    return ['ai', '기술명은 80자씩 200개, 대체 키워드는 20자씩 20개까지 입력할 수 있습니다.'];
  }
}

export function cleanDraft(input: Draft, previous?: Draft): Draft {
  const cleanMenu = (items: MenuItem[]) => items.map(row => ({ ...row, label: row.label.trim(), href: row.href.trim() }));
  const words = (items: string[]) => [...new Set(items.map(word => word.trim()).filter(Boolean))];
  const ai = input.ai_settings;
  const mail = input.mail_settings;
  const result = {
    ...input,
    page_content: Object.fromEntries(copyKeys.map(key => [key, input.page_content[key].trim()])) as PageCopy,
    header_links: cleanMenu(input.header_links),
    footer_links: cleanMenu(input.footer_links),
    hero_image_light: input.hero_image_light.trim(),
    hero_image_dark: input.hero_image_dark.trim(),
    technology_aliases: input.technology_aliases.map(row => ({ from: row.from.trim(), to: row.to.trim() })),
    ai_settings: { ...ai, model: ai.model.trim(), techTerms: words(ai.techTerms),
      summaryPrompt: ai.summaryPrompt.trim(), keywordPrompt: ai.keywordPrompt.trim(),
      priorityKeywords: words(ai.priorityKeywords), fallbackKeywords: words(ai.fallbackKeywords) },
    mail_settings: { ...mail, noSubject: mail.noSubject.trim(), owner: mail.owner.trim(), sender: mail.sender.trim(), senderName: mail.senderName.trim() },
  };
  if (!previous) return result;
  const changed = changedSettings(input, previous);
  return { ...previous, ...Object.fromEntries(changed.map(key => [key, result[key]])) };
}
