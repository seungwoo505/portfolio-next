import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE_URL } from './site-config';

const path = '/favicon.svg';
const icon = 'data:image/svg+xml;base64,' + readFileSync(join(process.cwd(), 'public', 'favicon.svg')).toString('base64');

export function siteIcons(src?: string) {
  if (!src || src === path || src === SITE_URL + path) return { icon, apple: path };
  return { icon: src, shortcut: src, apple: src };
}
