import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { brotliDecompress } from 'node:zlib';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerApiBaseUrl } from '@/lib/api-config';
import { isCurrentProjectCover } from '@/lib/project-preview';
import covers from '@/lib/project-previews.json';

const files = Object.entries(covers).flatMap(([source, cover]) =>
  'sha256' in cover ? [{ source, slug: cover.slug, file: cover.sha256 + '.gif', sha256: cover.sha256 }] : []
);

const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

async function readCover(file: string, sha256: string) {
  const br = await readFile(join(process.cwd(), 'build', 'project-covers', file + '.br'));
  const identity = await promisify(brotliDecompress)(br);
  if (digest(identity) !== sha256) throw new Error('GIF 검증 실패');
  return { br, identity, etags: { br: `"${digest(br)}"`, identity: `"${sha256}"` } };
}

const assets = new Map<string, ReturnType<typeof readCover>>();

function selectEncoding(value?: string) {
  const weights = new Map<string, number>();
  for (const entry of value?.toLowerCase().split(',') ?? []) {
    const [name, q] = entry.trim().split(/\s*;\s*q\s*=\s*/);
    const weight = q === undefined ? 1 : Number(q);
    weights.set(name, weight >= 0 && weight <= 1 ? weight : 0);
  }
  const br = weights.get('br') ?? weights.get('*') ?? 0;
  const identity = weights.get('identity') ?? (weights.get('*') === 0 ? 0 : 1);
  if (br > 0 && br >= identity) return 'br';
  return identity > 0 ? 'identity' : null;
}

// App Router의 sendResponse는 Content-Encoding과 Content-Length를 제거한다.
export const config = { api: { bodyParser: false, responseLimit: '8mb' } };

export default async function serveCover(request: NextApiRequest, response: NextApiResponse) {
  function unavailable(status: number) {
    response.statusCode = status;
    response.setHeader('Cache-Control', 'no-store');
    response.end();
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return unavailable(405);
  }
  const asset = files.find(item => item.file === request.query.file);
  if (!asset) return unavailable(404);

  // 304 응답도 현재 공개 상태를 확인한 뒤에만 허용한다.
  try {
    if (!await isCurrentProjectCover(getServerApiBaseUrl(), asset.slug, asset.source)) return unavailable(404);
  } catch {
    return unavailable(503);
  }

  const encoding = selectEncoding(request.headers['accept-encoding']);
  if (!encoding) return unavailable(406);
  const pending = assets.get(asset.file) ?? readCover(asset.file, asset.sha256);
  assets.set(asset.file, pending);
  const data = await pending.catch(() => null);
  if (!data) {
    assets.delete(asset.file);
    response.setHeader('Location', asset.source);
    return unavailable(307);
  }

  const etag = data.etags[encoding];
  response.setHeader('Content-Type', 'image/gif');
  response.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
  response.setHeader('Vary', 'Accept-Encoding');
  response.setHeader('ETag', etag);
  if (encoding === 'br') response.setHeader('Content-Encoding', 'br');
  const validators = request.headers['if-none-match']?.split(',').map(v => v.trim().replace(/^W\//, ''));
  if (validators?.includes('*') || validators?.includes(etag)) {
    response.statusCode = 304;
    response.end();
    return;
  }
  const body = data[encoding];
  response.setHeader('Content-Length', body.byteLength);
  response.end(request.method === 'HEAD' ? undefined : body);
}
