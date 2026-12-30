import { SITE_URL } from './site-config';
import type { SiteSettings } from '@/types';

export const sectionNames = {
  hero: '첫 화면', projects: '대표 프로젝트', contributions: '오픈소스 기여', skills: '기술', blog: '추천 글', contact: '연락 안내',
};
export type SectionId = keyof typeof sectionNames;
export type HomeLayout = { id: SectionId; visible: boolean }[];
export type MenuItem = { href: string; label: string };
export type TechnologyAlias = { from: string; to: string };
export const defaultLayout: HomeLayout = (Object.keys(sectionNames) as SectionId[]).map(id => ({ id, visible: true }));
export const defaultHeader = [
  { href: '/', label: '홈' }, { href: '/about', label: '소개' }, { href: '/projects', label: '프로젝트' },
  { href: '/blog', label: '블로그' }, { href: '/contact', label: '연락하기' },
];
export const defaultFooter = [defaultHeader[2], defaultHeader[1], defaultHeader[3], { href: '/rss.xml', label: 'RSS 구독' }, defaultHeader[4]];
export const defaultHeroImages = { light: '/images/noonday-glass-light.webp', dark: '/images/noonday-glass.webp' };
export const defaultLimits = { home_post_limit: 2, home_project_limit: 2, blog_featured_limit: 0, rss_item_limit: 20, home_technology_limit: 4, blog_tag_limit: 3 };

export const contactDefaults = {
  contact_description: '궁금한 점이나 협업하고 싶은 일이 있다면 메시지를 남겨주세요.',
  contact_form_name_placeholder: '홍길동',
  contact_form_email_placeholder: 'hello@example.com',
  contact_form_subject_placeholder: '문의 제목',
  contact_form_message_placeholder: '어떤 이야기를 나누고 싶으신가요?',
  contact_form_submit_text: '메시지 전송',
};

export const defaultCopy = {
  sortPublished: '발행일순',
  sortCreated: '생성일순',
  sortRegistered: '등록일순',
  sortTitle: '제목순',
  sortViews: '조회수순',
  sortOrder: '표시순서',
  listApply: '검색 및 정렬 적용',
  listPrev: '이전',
  listNext: '다음',
  breadcrumbHome: '홈',
  viewsLabel: '조회',
  registeredLabel: '등록일',
  readingSuffix: '분 읽기',
  tagSelection: '선택한 태그 중 하나를 포함한 글',
  techSelection: '선택한 기술 중 하나를 포함한 프로젝트',
  listLoading: '불러오는 중',
  listConnection: '서버와의 연결에 문제가 발생했습니다.',
  listBodyFailure: '검색할 본문을 불러올 수 없습니다.',
  listMoreFailure: '전체 목록을 불러올 수 없습니다.',
  listFetchFailure: '목록을 불러오지 못했습니다.',
  aboutExperienceFailure: '경력을 불러오지 못했습니다.',
  aboutSkillsFailure: '기술 정보를 불러오지 못했습니다.',
  aboutInterestsFailure: '관심사를 불러오지 못했습니다.',
  detailWait: '잠시만 기다려 주세요',
  detailFailed: '내용을 불러올 수 없습니다.',
  detailHint: '연결에 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  detailReload: '다시 불러오는 중…',
  detailRetryFailure: '다시 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
  detailBlogBack: '블로그 목록으로',
  detailProjectBack: '프로젝트 목록으로',
  detailBlogFailure: '지금은 글을 불러올 수 없습니다.',
  detailProjectFailure: '지금은 프로젝트를 불러올 수 없습니다.',
  detailRetryHint: '잠시 후 이 페이지를 다시 열어 주세요.',
  detailMissingHint: '주소를 확인하거나 목록에서 다시 찾아보세요.',
  contactOptional: '선택',
  contactMissingName: '이름을 입력해 주세요.',
  contactMissingEmail: '이메일 주소를 입력해 주세요.',
  contactMissingMessage: '메시지를 입력해 주세요.',
  contactInvalidEmail: '이메일 주소를 올바른 형식으로 입력해 주세요. 예: hello@example.com',
  contactNetwork: '네트워크 오류가 발생했습니다.',
  contactFailure: '전송 중 오류가 발생했습니다.',
  contactChecking: '문의 접수 상태를 확인하고 있습니다.',
  contactUnavailable: '문의 접수 상태를 확인하지 못했습니다.',
  contactCheckAgain: '다시 확인',
  projectStatus: '개발 상태',
  projectOpsStatus: '운영 상태',
  projectOngoing: '진행 중',
  projectCompleted: '개발 완료',
  projectPlanned: '기획 단계',
  projectPaused: '진행 보류',
  projectOperating: '운영 중',
  projectGallery: '프로젝트 갤러리',
  blogCommentsAuthor: '이름',
  blogCommentsBody: '댓글 내용',
  blogCommentsRequired: '이름과 댓글을 모두 입력해 주세요.',
  blogCommentsFailure: '댓글을 전송하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  blogCommentsSending: '전송 중…',
  blogCommentsLoading: '댓글을 불러오고 있습니다.',
  blogCommentsLoadError: '댓글을 불러오지 못했습니다.',
  blogCommentsMore: '이전 댓글 더 보기',
  blogNoResults: '조건에 맞는 글이 없습니다.',
  projectsNoResults: '조건에 맞는 프로젝트가 없습니다.',
  listNoMatch: '검색어나 필터를 바꿔 보세요.',
  listFilterHint: '다른 필터를 선택해 보세요.',
  listReset: '조건 초기화',
  blogEmpty: '아직 포스트가 없습니다.',
  blogEmptyHint: '새로운 개발 기록이 등록되면 이곳에서 확인할 수 있습니다.',
  projectsEmpty: '아직 프로젝트가 없습니다.',
  projectsEmptyHint: '프로젝트가 등록되면 이곳에서 확인할 수 있습니다.',
  notFoundTitle: '페이지를 찾을 수 없어요',
  notFoundBlog: '글을 찾을 수 없어요',
  notFoundProject: '프로젝트를 찾을 수 없어요',
  notFoundHint: '주소가 잘못되었거나 페이지가 이동했을 수 있습니다.',
  notFoundHome: '홈으로 돌아가기',
  notFoundBlogLink: '글 목록으로 돌아가기',
  notFoundProjectLink: '프로젝트 목록으로 돌아가기',
  blogListFailure: '글을 불러오지 못했습니다.',
  projectListFailure: '프로젝트를 불러오지 못했습니다.',
  listRetryHint: '잠시 후 다시 시도해 주세요.',
  retryAction: '다시 시도',
  bodyFailure: '콘텐츠를 불러올 수 없습니다.',
  homeSettingsFailure: '사이트 설정을 불러오지 못했습니다.',
  aboutFailure: '일부 정보를 불러오지 못했습니다.',
  siteName: '포트폴리오',
  headerName: 'noonday',
  brandName: 'Noonday',
  brandHeading: '왜 Noonday인가요?',
  brandStory: 'Noonday는 정오라는 뜻입니다. 정오에 사물의 윤곽이 또렷하게 보이듯, 제가 무엇을 만들었고 왜 그렇게 만들었는지 보여 주고 싶었습니다.',
  brandLink: '이름에 담긴 뜻 ↗',
  heroName: '',
  heroRole: '',
  heroDescription: '',
  heroProject: '프로젝트 보기',
  heroAbout: '소개 보기',
  heroGithub: 'GitHub',
  heroContributions: '오픈소스 기여',
  heroContact: '연락하기',
  heroPrimaryLabel: '',
  heroSecondaryLabel: '',
  heroPrimaryUrl: '',
  heroSecondaryUrl: '',
  homeProjectsTitle: '대표 프로젝트',
  homeProjectsDescription: '',
  homeProjectsLink: '전체 보기',
  homePrTitle: '오픈소스 기여',
  homePrDescription: '',
  homePrLink: '',
  homeSkillsTitle: '사용 기술',
  homeSkillsDescription: '소개 페이지에서 기술별 활용 사례를 확인할 수 있습니다.',
  homeSkillsLink: '활용 사례 보기',
  homeBlogTitle: '개발 기록',
  homeBlogDescription: '화면이 늦게 뜨거나 조회 응답이 오지 않을 때 어디부터 살펴봤는지 적었습니다.',
  homeBlogLink: '모든 글 보기',
  readPost: '글 읽기',
  homeContactTitle: '프로젝트를 보다가 궁금한 점이 생기셨나요?',
  homeContactDescription: '프로젝트 이름을 함께 보내 주시면 답변드리겠습니다.',
  homeContactLink: '연락하기',
  homeContactUrl: '/contact',
  aboutTitle: '소개',
  aboutStory: '일하는 방식',
  aboutExperience: '경력과 경험',
  aboutSkills: '기술 스택',
  aboutInterests: '관심사',
  aboutTechnical: '기술적 관심사',
  aboutPersonal: '개인적 관심사',
  aboutResume: '이력서 보기',
  aboutContactTitle: '제 작업에 관해 궁금한 점이 있으신가요?',
  aboutContactDescription: '관심 있게 보신 글이나 프로젝트 이름을 함께 알려 주시면 답변드리겠습니다.',
  aboutContactLink: '연락하기',
  aboutContactUrl: '/contact',
  aboutProjectsLink: '프로젝트 보기',
  projectsTitle: '프로젝트',
  projectsIntro: '직접 운영하는 이 사이트부터 팀으로 만든 서비스까지, 제가 맡은 기능과 만들면서 고친 문제를 정리했습니다.',
  projectsSearch: '제목·설명·본문·기술 검색 (초성 가능)',
  projectsMeta: '프로젝트 목록과 상세 기록을 살펴보세요.',
  projectsContactLabel: '함께 일하기',
  projectsContactTitle: '함께 만들고 싶은 서비스가 있으신가요?',
  projectsContactDescription: '어떤 문제를 해결하고 싶은지 간단히 들려주세요.',
  projectsContactLink: '연락하기',
  projectsContactUrl: '/contact',
  projectsGithub: 'GitHub 보기 ↗',
  projectFeatured: '대표 프로젝트',
  projectAction: '프로젝트 살펴보기',
  projectLink: '프로젝트 링크',
  projectSource: 'GitHub',
  projectDemo: '프로젝트 보기',
  projectRepository: 'GitHub 저장소',
  projectIntroTitle: '프로젝트 소개',
  projectPeriod: '개발 기간',
  projectBack: '← 모든 프로젝트 보기',
  projectRelated: '개발 기록 읽기 →',
  blogBack: '← 모든 글 보기',
  blogRelated: '프로젝트 살펴보기 →',
  blogTitle: '개발 기록',
  blogIntro: '버튼은 한 번 눌렀는데 서버에는 요청이 두 번 왔습니다. 이런 문제를 만날 때마다 어디부터 확인했고 무엇을 고쳤는지 적었습니다.',
  blogSearch: '제목·본문 검색 (초성 가능)',
  blogFeatured: '추천 글',
  blogMetaTitle: '블로그',
  blogMeta: '블로그에 공개한 글을 살펴보세요.',
  blogCommentsTitle: '댓글',
  blogCommentsGuide: '이름과 댓글은 관리자 승인 후 공개됩니다. 연락처 등 개인정보는 남기지 마세요.',
  blogCommentsPlaceholder: '1,500자 이내로 입력해 주세요.',
  blogCommentsSubmit: '댓글 보내기',
  blogCommentsNotice: '댓글을 접수했습니다. 관리자가 승인하면 여기에 표시됩니다.',
  blogCommentsEmpty: '아직 공개된 댓글이 없습니다.',
  rssTitle: '',
  rssDescription: '최근 블로그 글',
  contactLabel: '연락처',
  contactTitle: '함께 만들고 싶은 일이 있나요?',
  contactForm: '문의 내용',
  contactGuideTitle: '문의 안내',
  contactGuide: '프로젝트에 관한 질문은 프로젝트 이름과 궁금한 점을 함께 남겨 주세요. 적어 주신 이메일로 답변드리겠습니다.',
  contactReceipt: '접수 결과는 이 화면에서 확인할 수 있습니다. 입력하신 이메일로 문의 사본도 보내드립니다.',
  contactDisabled: '연락처 폼이 비활성화되었습니다',
  contactDisabledDescription: '현재 연락처 폼을 통한 메시지 전송이 불가능합니다.',
  contactAlternative: '문의 폼 대신 아래 연락처를 이용해 주세요.',
  contactAbout: '소개 페이지 보기',
  contactRequired: '* 표시는 필수 항목입니다.',
  contactName: '이름',
  contactEmail: '이메일',
  contactSubject: '제목',
  contactMessage: '메시지',
  contactPhone: '전화번호',
  contactAddress: '주소',
  contactPending: '전송 중...',
  contactSent: '접수 완료',
  contactRetry: '다시 전송',
  contactHours: '연락 가능 시간',
  footerName: '',
  footerDescription: '',
  footerSocial: '다른 곳에서도 만나요',
  footerAdmin: '관리자',
  footerCopyright: '',
  maintenanceLabel: '사이트 점검',
  maintenanceTitle: '잠시 쉬어 갑니다.',
  maintenanceDescription: '사이트를 점검하고 있습니다. 잠시 후 다시 방문해 주세요.',
};

export type PageCopy = typeof defaultCopy;
export type CopyKey = keyof PageCopy;
export const requiredText = new Set<CopyKey>([
  'sortPublished', 'sortCreated', 'sortRegistered', 'sortTitle', 'sortViews', 'sortOrder', 'listApply', 'listPrev', 'listNext',
  'breadcrumbHome', 'viewsLabel', 'registeredLabel', 'readingSuffix', 'tagSelection', 'techSelection', 'listLoading',
  'listConnection', 'listBodyFailure', 'listMoreFailure', 'listFetchFailure', 'aboutExperienceFailure', 'aboutSkillsFailure', 'aboutInterestsFailure',
  'detailWait', 'detailFailed', 'detailHint', 'detailReload', 'detailRetryFailure', 'detailBlogBack', 'detailProjectBack', 'detailBlogFailure', 'detailProjectFailure', 'detailRetryHint', 'detailMissingHint',
  'contactOptional', 'contactMissingName', 'contactMissingEmail', 'contactMissingMessage', 'contactInvalidEmail', 'contactNetwork', 'contactFailure', 'contactChecking', 'contactUnavailable', 'contactCheckAgain',
  'projectStatus', 'projectOpsStatus', 'projectOngoing', 'projectCompleted', 'projectPlanned',
  'projectPaused', 'projectOperating', 'projectGallery', 'blogCommentsAuthor', 'blogCommentsBody',
  'blogCommentsRequired', 'blogCommentsFailure', 'blogCommentsSending', 'blogCommentsLoading', 'blogCommentsLoadError',
  'blogCommentsMore', 'blogNoResults', 'projectsNoResults', 'listNoMatch', 'listFilterHint',
  'listReset', 'blogEmpty', 'blogEmptyHint', 'projectsEmpty', 'projectsEmptyHint',
  'notFoundTitle', 'notFoundBlog', 'notFoundProject', 'notFoundHint', 'notFoundHome',
  'notFoundBlogLink', 'notFoundProjectLink', 'blogListFailure', 'projectListFailure', 'listRetryHint',
  'retryAction', 'bodyFailure', 'homeSettingsFailure', 'aboutFailure',
  'siteName', 'headerName', 'heroProject', 'heroAbout', 'heroGithub', 'heroContributions', 'heroContact',
  'homeProjectsTitle', 'homePrTitle', 'homeSkillsTitle', 'homeBlogTitle', 'homeContactTitle', 'aboutTitle',
  'aboutStory', 'aboutExperience', 'aboutSkills', 'aboutInterests', 'projectsTitle', 'projectPeriod', 'blogTitle',
  'projectAction', 'projectLink', 'projectSource', 'projectDemo', 'projectRepository', 'projectIntroTitle',
  'blogCommentsTitle', 'blogCommentsSubmit', 'blogCommentsNotice',
  'contactName', 'contactEmail', 'contactSubject', 'contactMessage', 'contactPhone', 'contactAddress', 'contactPending', 'contactSent', 'contactRetry',
  'blogFeatured', 'blogMetaTitle', 'contactTitle', 'contactForm', 'contactDisabled', 'contactAbout', 'readPost', 'maintenanceTitle',
]);

export function safeDestination(value: unknown) {
  if (typeof value !== 'string' || /[\\\s]/.test(value) || !/^(?:\/(?!\/)|https:\/\/)/i.test(value)) return false;
  try {
    const url = new URL(value, 'https://example.org');
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function pageCopy(settings?: Pick<SiteSettings, 'page_content'>): PageCopy {
  const raw = settings?.page_content;
  if (!raw || typeof raw !== 'object') return defaultCopy;
  const result = { ...defaultCopy };
  for (const key of Object.keys(defaultCopy) as CopyKey[]) {
    const text = raw[key];
    if (typeof text !== 'string' || text.length > 2000 || (!text.trim() && requiredText.has(key))) continue;
    if (key.endsWith('Url') && text.trim() && !safeDestination(text.trim())) continue;
    result[key] = text.trim();
  }
  return result;
}

export function hasBrandStory(copy: PageCopy) {
  return Boolean(copy.brandHeading && copy.brandStory);
}

export function readLayout(value?: HomeLayout): HomeLayout {
  if (!Array.isArray(value) || value.length !== defaultLayout.length ||
    !defaultLayout.every(({ id }) => value.some(item => item?.id === id && typeof item.visible === 'boolean')) ||
    !value.some(item => item.visible)) return defaultLayout;
  return value;
}

export function limitMinimum(key: keyof typeof defaultLimits) {
  return ['blog_featured_limit', 'home_technology_limit', 'blog_tag_limit'].includes(key) ? 0 : 1;
}

export function readLimit(key: keyof typeof defaultLimits, value?: number) {
  const min = limitMinimum(key);
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= 50 ? value : defaultLimits[key];
}

function enabledDestination(href: string, settings: SiteSettings) {
  if (!safeDestination(href)) return false;
  const url = new URL(href, SITE_URL);
  if (url.origin !== SITE_URL && !(settings.canonical_scope === 'site' && url.origin === settings.canonical_url?.replace(/\/$/, ''))) return true;
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/rss.xml') return settings.enable_rss === true && settings.enable_blog !== false;
  if (/^\/blog(?:\/|$)/.test(path)) return settings.enable_blog !== false;
  if (/^\/projects(?:\/|$)/.test(path)) return settings.enable_projects !== false;
  if (path === '/about' && url.hash === '#noonday') return hasBrandStory(pageCopy(settings));
  return true;
}

export function menuItems(settings: SiteSettings, area: 'header' | 'footer') {
  const items = area === 'header' ? settings.header_links : settings.footer_links;
  const fallback = area === 'header' ? defaultHeader : defaultFooter;
  return (Array.isArray(items) ? items : fallback).filter(item =>
    item && typeof item.label === 'string' && item.label.trim() && enabledDestination(item.href, settings));
}

export function visibleCopy(settings: SiteSettings = {}) {
  const copy = { ...pageCopy(settings) };
  for (const field of ['heroPrimaryUrl', 'heroSecondaryUrl', 'homeContactUrl', 'aboutContactUrl', 'projectsContactUrl'] as const) {
    if (!copy[field] || enabledDestination(copy[field], settings)) continue;
    copy[field] = '';
    if (field === 'heroPrimaryUrl') copy.heroPrimaryLabel = '';
    if (field === 'heroSecondaryUrl') copy.heroSecondaryLabel = '';
  }
  return copy;
}

export function resolveTechnologyFilters(filters: string[], aliases?: TechnologyAlias[]) {
  if (!Array.isArray(aliases)) return filters;
  const names = new Map(aliases.filter(row => typeof row?.from === 'string' && typeof row.to === 'string' && row.to.trim())
    .map(row => [row.from.trim().toLowerCase(), row.to.trim()]));
  return [...new Set(filters.map(name => names.get(name.toLowerCase()) || name))];
}
