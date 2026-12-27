import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { NextApiRequest, NextApiResponse } from 'next';
import { sendChunk } from '@/lib/static-chunks';

export const config = { api: { bodyParser: false } };
const root = join(/* turbopackIgnore: true */ process.cwd(), '.next');
let index: Promise<Record<string, string>> | undefined;

export default async function serveChunk(req: NextApiRequest, res: NextApiResponse) {
  index ??= readFile(join(/* turbopackIgnore: true */ root, 'compressed', 'index.json'), 'utf8')
    .then(text => JSON.parse(text)).catch(() => ({}));
  return sendChunk(root, req.query.chunk as string, await index, req, res);
}
