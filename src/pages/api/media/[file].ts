import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { setTimeout as delay } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServerApiBaseUrl } from '@/lib/api-config';
import { mediaName } from '@/lib/media';

// 공개 여부는 매번 확인한다. 본문 없는 응답은 검증했던 파일이 그대로일 때만 다시 읽지 않는다.
const verified = new Map<string, string>();
const pending = new Map<string, Promise<Buffer>>();
async function readVerified(path: string, sha: string, headersOnly: boolean) {
  const stat = await lstat(path, { bigint: true });
  if (!stat.isFile()) throw new Error('올바르지 않은 이미지 파일입니다.');
  const fingerprint = [sha, stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(':');
  if (headersOnly && verified.get(path) === fingerprint) return { length: Number(stat.size) };

  const key = path + ':' + fingerprint;
  let reading = pending.get(key);
  if (!reading) {
    reading = readFile(path).then(bytes => {
      if (createHash('sha256').update(bytes).digest('hex') !== sha) throw new Error('이미지 무결성 검사 실패');
      if (verified.size >= 256) verified.delete(verified.keys().next().value!);
      verified.set(path, fingerprint);
      return bytes;
    }).finally(() => pending.delete(key));
    pending.set(key, reading);
  }
  const bytes = await reading;
  return { length: bytes.length, bytes };
}

function encodings(value: string | undefined, available: boolean) {
  const weights = new Map<string, number>();
  for (const part of value?.toLowerCase().split(',') ?? []) {
    const [name, quality] = part.trim().split(/\s*;\s*q\s*=\s*/);
    const weight = quality === undefined ? 1 : Number(quality);
    weights.set(name, weight >= 0 && weight <= 1 ? weight : 0);
  }
  const br = available ? weights.get('br') ?? weights.get('*') ?? 0 : 0;
  const raw = weights.get('identity') ?? (weights.get('*') === 0 ? 0 : 1);
  return { br: br > 0 && br >= raw, raw: raw > 0 };
}

function byteRange(header: string, length: number) {
  const pair = /^bytes=(\d*)-(\d*)$/i.exec(header);
  if (!pair || (!pair[1] && !pair[2])) return;
  const start = pair[1] ? Number(pair[1]) : Math.max(0, length - Number(pair[2]));
  const end = pair[1] && pair[2] ? Math.min(Number(pair[2]), length - 1) : length - 1;
  return start <= end ? { start, end } : null;
}

// 큰 GIF는 처음 1MiB를 더 천천히 보내 초기 집중 전송과 뒤쪽 재전송을 줄인다.
async function* gifChunks(body: Buffer) {
  const size = 128 * 1024;
  for (let offset = 0; offset < body.length; offset += size) {
    const interval = offset < 1024 * 1024 ? 12 : 4;
    const next = performance.now() + interval;
    yield body.subarray(offset, offset + size);
    const remaining = Math.ceil(next - performance.now());
    if (offset + size < body.length && remaining > 0) await delay(remaining);
  }
}

export const config = { api: { bodyParser: false, responseLimit: '50mb' } };

export default async function serveMedia(request: NextApiRequest, response: NextApiResponse) {
  function unavailable(status: number) {
    response.statusCode = status;
    response.setHeader('Cache-Control', 'no-store');
    response.end();
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return unavailable(405);
  }
  const name = request.query.file;
  const parsed = typeof name === 'string' && mediaName(name);
  if (!parsed) return unavailable(404);
  const { file, sha, preview, video, extension } = parsed;
  const root = process.env.PORTFOLIO_MEDIA_ROOT || join(process.cwd(), '..',
    process.env.NODE_ENV === 'development' ? 'portfolio-server' : 'backend', 'uploads', 'images', '.media');

  try {
    const check = await fetch(getServerApiBaseUrl() + '/public/media/' + file, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000),
    });
    if (check.status === 404) return unavailable(404);
    if (!check.ok) return unavailable(503);
    const { success, data } = await check.json();
    if (!success || data?.filename !== file) return unavailable(503);
    if (video && !data.video_sha256) return unavailable(404);
    const options = encodings(request.headers['accept-encoding'], !video && !preview && extension === 'gif' && Boolean(data.br_sha256));
    if (!options.raw && !options.br) return unavailable(406);

    const path = join(/* turbopackIgnore: true */ root, sha);
    let compressed = options.br;
    const normal = video ? 'motion.mp4' : preview ? 'preview.webp' : 'original.' + extension;
    const normalHash = video ? data.video_sha256 : preview ? data.preview_sha256 : sha;
    const validators = request.headers['if-none-match']?.split(',').map(v => v.trim().replace(/^W\//, ''));
    const matches = (tag: string) => validators?.includes('*') || validators?.includes(tag);
    const headersOnly = (hash: string) => request.method === 'HEAD' || Boolean(matches('"' + hash + '"'));
    let asset: Awaited<ReturnType<typeof readVerified>> | undefined;
    if (compressed) {
      try {
        asset = await readVerified(join(/* turbopackIgnore: true */ path, normal + '.br'), data.br_sha256, headersOnly(data.br_sha256));
      } catch {
        if (!options.raw) return unavailable(503);
        compressed = false;
      }
    }
    asset ??= await readVerified(join(/* turbopackIgnore: true */ path, normal), normalHash, headersOnly(normalHash));
    const etag = '"' + (compressed ? data.br_sha256 : normalHash) + '"';
    response.setHeader('Content-Type', video ? 'video/mp4' : 'image/' + (preview ? 'webp' : extension === 'jpg' ? 'jpeg' : extension));
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-cache, must-revalidate, no-transform');
    response.setHeader('Vary', 'Accept-Encoding');
    response.setHeader('ETag', etag);
    if (compressed) response.setHeader('Content-Encoding', 'br');
    if (matches(etag)) {
      response.statusCode = 304;
      response.end();
      return;
    }
    if (video) response.setHeader('Accept-Ranges', 'bytes');
    let body = asset.bytes;
    if (request.method === 'HEAD') {
      response.setHeader('Content-Length', asset.length);
      return response.end();
    }
    if (!body) return unavailable(503);
    if (video) {
      const { range, 'if-range': ifRange } = request.headers;
      if (range && (!ifRange || ifRange === etag)) {
        const part = byteRange(range, body.byteLength);
        if (part === null) {
          response.setHeader('Content-Range', 'bytes */' + body.byteLength);
          return unavailable(416);
        }
        if (part) {
          response.statusCode = 206;
          response.setHeader('Content-Range', 'bytes ' + part.start + '-' + part.end + '/' + body.byteLength);
          body = body.subarray(part.start, part.end + 1);
        }
      }
    }
    response.setHeader('Content-Length', body.byteLength);
    if (extension === 'gif' && !video && !preview && body.byteLength >= 4 * 1024 * 1024) {
      await pipeline(gifChunks(body), response);
      return;
    }
    response.end(body);
  } catch {
    if (response.destroyed) return;
    if (response.headersSent) return response.destroy();
    return unavailable(503);
  }
}
