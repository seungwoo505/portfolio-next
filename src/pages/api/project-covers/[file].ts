import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerApiBaseUrl } from '@/lib/api-config';

export default async function legacyCover(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).end();
  }
  const file = request.query.file;
  if (typeof file !== 'string' || !/^[a-f0-9]{64}\.gif$/.test(file)) return response.status(404).end();
  try {
    const lookup = await fetch(getServerApiBaseUrl() + '/public/projects/covers/' + file, {
      cache: 'no-store', signal: AbortSignal.timeout(3000), redirect: 'error',
    });
    if (lookup.status === 404) return response.status(404).end();
    if (!lookup.ok) return response.status(503).end();
    const { success, data } = await lookup.json();
    const target = data?.file;
    if (!success || (target !== file && target !== file.replace('.gif', '-p.gif'))) return response.status(404).end();
    response.redirect(307, '/api/media/' + target);
  } catch {
    response.status(503).end();
  }
}
