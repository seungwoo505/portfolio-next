export const periods = {
  today: '오늘', yesterday: '어제', '7d': '7일', '30d': '30일', all: '전체', custom: '직접 지정',
};

export type Period = keyof typeof periods;
export type Filter = { dataset?: 'legacy'; period: Period; country: string; from?: string; to?: string };
export type Counts = { views: number; visitors: number };
type LogCounts = { requests: number; uniqueIps: number };
export type Group<K extends string | null = string> = Counts & { key: K };
type Series<T> = {
  window: { start: string; end: string };
  from: string | null;
  to: string;
  country: string;
  selected: T;
  daily: (T & { key: string })[];
  countries: (T & { key: string | null })[];
  pages: (T & { key: string | null })[];
};
export type Report = (Series<Counts> & {
  dataset: 'live';
  today: string;
  todayStats: Counts;
  total: Counts;
  devices: Group<string | null>[];
  sources: Group<string | null>[];
}) | (Series<LogCounts> & { dataset: 'legacy' });
export type IpReport = {
  dataset: 'live' | 'legacy';
  page: number;
  hasNext: boolean;
  rows: ((Counts | { requests: number }) & { recordId: number; country: string | null; ip: string; lastSeen: string })[];
};
export type IpPageOrder = 'pages' | 'timeline';
export type IpPages = {
  dataset: IpReport['dataset'];
  order: IpPageOrder;
  page: number;
  hasNext: boolean;
  rows: (({ count: number } | { position: number }) & {
    path: string; title: string | null; available: boolean; at: string;
  })[];
};

export const liveLabels = { audience: '방문자', unit: '명', views: '조회수', times: '회' };
export const logLabels = { audience: '고유 IP', unit: '개', views: '조회 요청', times: '건' };

export function chartCounts(row: Counts | LogCounts): Counts {
  return 'requests' in row ? { views: row.requests, visitors: row.uniqueIps } : row;
}

export function chartGroup<K extends string | null>(row: (Counts | LogCounts) & { key: K }): Group<K> {
  return { key: row.key, ...chartCounts(row) };
}

const sources: Record<string, string> = {
  direct: '직접 방문·출처 없음', internal: '사이트 내 이동', google: 'Google', naver: '네이버',
  github: 'GitHub', bing: 'Bing', daum: '다음', other: '기타 외부 사이트',
};
const devices: Record<string, string> = { desktop: 'PC', mobile: '모바일', tablet: '태블릿' };
const sites: Record<string, string> = {
  '/': '홈', '/blog': '블로그', '/projects': '프로젝트', '/about': '소개', '/contact': '연락처', '/settings': '사이트 설정',
};
const regions = new Intl.DisplayNames('ko', { type: 'region' });
const number = new Intl.NumberFormat('ko-KR');
const time = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const detailTime = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
export const visitTime = (value: string) => detailTime.format(new Date(value));
export const formatNumber = (value: number) => number.format(value);
export const localTime = (value: string) => time.format(new Date(value));
export const isCountryCode = (code: string | null): code is string => typeof code === 'string' && /^[A-Z]{2}$/.test(code);
export function countryName(code: string | null) {
  if (!isCountryCode(code)) return '국가 정보 없음';
  return code === 'ZZ' ? '미확인' : regions.of(code) ?? code;
}
export const sourceName = (key: string) => sources[key] ?? '기타';
export const deviceName = (key: string) => devices[key] ?? '기타';
export const pageName = (key: string) => sites[key] ?? (key || '알 수 없는 페이지');
export const isSitePath = (path: string) => Object.hasOwn(sites, path) || /^\/(blog|projects)\/[a-z0-9가-힣]+(?:-[a-z0-9가-힣]+)*$/.test(path);
export const shortDate = (value: string) => value.slice(5).replace('-', '.');
export const fullDate = (value: string) => value.replaceAll('-', '.');
export const releaseTime = (kst: string) => fullDate(kst.slice(0, 10)) + ' ' + kst.slice(11, 19);

export function dailySeries(data: Report): Group[] {
  const first = data.from ?? data.daily[0]?.key;
  if (!first) return [];
  const days = new Map(data.daily.map(row => [row.key, chartGroup(row)]));
  const end = Date.parse(data.to);
  const result: Group[] = [];
  for (let i = Date.parse(first); i <= end; i += 86400000) {
    const key = new Date(i).toISOString().slice(0, 10);
    result.push(days.get(key) ?? { key, visitors: 0, views: 0 });
  }
  return result;
}
