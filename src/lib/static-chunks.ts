import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { NextApiRequest, NextApiResponse } from 'next';
import { encodings } from './http-encoding';

export async function sendChunk(root: string, name: string, index: Record<string, string>,
  req: NextApiRequest, res: NextApiResponse) {
  const fail = (status: number) => {
    res.statusCode = status;
    res.setHeader('Cache-Control', 'no-store');
    res.end();
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return fail(405);
  }
  if (typeof name !== 'string' || !/^[\w-]+\.(js|css)$/.test(name)) return fail(404);
  const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex');
  const options = encodings(req.headers['accept-encoding'], Boolean(index[name]));
  let bytes: Buffer | undefined;
  if (options.br) {
    const packed = await readFile(join(/* turbopackIgnore: true */ root, 'compressed', name + '.br')).catch(() => null);
    if (packed && sha(packed) === index[name]) bytes = packed;
  }
  const br = Boolean(bytes);
  if (!bytes) {
    if (!options.raw) return fail(406);
    bytes = await readFile(join(/* turbopackIgnore: true */ root, 'static', 'chunks', name)).catch(() => undefined);
    if (!bytes) return fail(404);
  }
  const etag = '"' + (br ? index[name] : sha(bytes)) + '"';
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('ETag', etag);
  if (br) res.setHeader('Content-Encoding', 'br');
  if (req.headers['if-none-match']?.split(',').some(v => ['*', etag].includes(v.trim().replace(/^W\//, '')))) {
    res.statusCode = 304;
    return res.end();
  }
  res.setHeader('Content-Length', bytes.byteLength);
  res.end(req.method === 'HEAD' ? undefined : bytes);
}
