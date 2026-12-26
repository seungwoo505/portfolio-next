import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerApiBaseUrl } from '@/lib/api-config';
import { SITE_URL } from '@/lib/site-config';
import { isCurrentProjectCover } from '@/lib/project-preview';

// 이전 배포에서 공유된 두 GIF 주소도 현재 공개 표지가 일치할 때만 연결한다.
const existing = new Map([
  ['6a2aa753e0f7e7a0d52b5e85a3006e4d7986de35b0f881f36eb9b770de4bd89a.gif', { slug: '반려동물-레시피-공유-플랫폼', portrait: true }],
  ['6ca43dc84521a7caf137270e5fc049af5b46c4394d5a87ce9deb1bf2b3c884bf.gif', { slug: '데이터-거래-플랫폼', portrait: false }],
]);

export default async function legacyCover(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).end();
  }
  const file = request.query.file;
  if (typeof file !== 'string') return response.status(404).end();
  const cover = existing.get(file);
  if (!cover) return response.status(404).end();
  const path = '/api/media/' + (cover.portrait ? file.replace('.gif', '-p.gif') : file);
  try {
    const current = await isCurrentProjectCover(getServerApiBaseUrl(), cover.slug, SITE_URL + path);
    if (!current) return response.status(404).end();
    response.redirect(307, path);
  } catch {
    response.status(503).end();
  }
}
