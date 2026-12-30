const defaultSite = 'https://noonday.io';

function publicOrigin(value: string, key: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(key + '에 HTTPS 도메인을 지정해 주세요.');
  }
  const labels = url.hostname.split('.');
  if (url.protocol !== 'https:' || url.port === '0' || url.origin !== value || labels.length < 2 || url.hostname.length > 253 ||
      /^(localhost|local|internal|\d+)$/i.test(labels.at(-1)!) ||
      labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) {
    throw new Error(key + '에는 경로나 인증 정보가 없는 공개 HTTPS 도메인만 사용할 수 있습니다.');
  }
  return url.origin;
}

function origins(value: string | undefined, key: string) {
  if (!value?.trim()) return [];
  const entries = value.split(',');
  if (entries.length > 10) throw new Error(key + '에는 최대 10개까지 지정할 수 있습니다.');
  return entries.map(entry => publicOrigin(entry.trim(), key));
}

export const SITE_URL = publicOrigin(process.env.NEXT_PUBLIC_SITE_URL ?? defaultSite, 'NEXT_PUBLIC_SITE_URL');
export const DEFAULT_OG_IMAGE_URL = SITE_URL + '/og-image.svg';
function apiOrigin(input?: string) {
  if (!input?.trim().startsWith('https://')) return 'https://api.noonday.io';
  try {
    const url = new URL(input);
    if (!url.username && !url.password && !url.search && !url.hash) {
      return publicOrigin(url.origin, 'NEXT_PUBLIC_API_URL');
    }
  } catch {
    // 환경 변수의 원문은 오류에 포함하지 않는다.
  }
  throw new Error('NEXT_PUBLIC_API_URL에 올바른 공개 API 주소를 지정해 주세요.');
}

export const DEFAULT_PUBLIC_API_URL = apiOrigin(process.env.NEXT_PUBLIC_API_URL);

export const MEDIA_ORIGINS = [...new Set([SITE_URL, ...origins(
  process.env.NEXT_PUBLIC_LEGACY_MEDIA_ORIGINS ?? defaultSite, 'NEXT_PUBLIC_LEGACY_MEDIA_ORIGINS',
)])];
export const IMAGE_ORIGINS = origins(process.env.NEXT_PUBLIC_IMAGE_ORIGINS, 'NEXT_PUBLIC_IMAGE_ORIGINS');
