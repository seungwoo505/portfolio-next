import 'server-only';
import { createHash } from 'node:crypto';
import { createClient, type RedisClientType as Client } from '@redis/client';
import { connection } from 'next/server';
import type { ApiResponse } from '@/types';

const REVISION = 'portfolio:v1:cache:revision';
const EDITING = 'portfolio:v1:cache:editing';
const MAX_ENTRY_BYTES = 256 * 1024;
const TTL_SECONDS = 60;
const TIMEOUT_MS = 250;
const listOptions: Record<string, RegExp> = {
  page: /^[1-9]\d{0,3}$/, limit: /^(?:[1-9]|[1-4]\d|50)$/, view: /^list$/,
  sort: /^(?:created_at|published_at)$/, order: /^(?:asc|desc)$/,
  featured: /^(?:true|false)$/, status: /^published$/,
};
const tagOptions: Record<string, RegExp> = { type: /^(?:project|general|blog)$/, popular: /^true$/ };

function publicResource(path: string, url: URL): string | undefined {
  const match = /^\/public\/(posts|projects)(?:\/([^/?#]+))?$/.exec(path);
  let allowed: Record<string, RegExp> = {};
  if (match?.[2]) {
    let slug;
    try { slug = decodeURIComponent(match[2]); } catch { return; }
    if (slug === '.' || slug === '..' || /[/\\?#\u0000-\u001f]/.test(slug)) return;
  } else if (match) {
    allowed = match[1] === 'projects' ? { ...listOptions, view: /^(?:list|search)$/ } : listOptions;
  } else if (path === '/public/tags') {
    allowed = tagOptions;
  } else if (!/^\/public\/(?:settings|profile|contributions|skills(?:\/featured)?|experiences\/timeline|interests)$/.test(path)) {
    return;
  }
  for (const [name, value] of url.searchParams) {
    if (!Object.hasOwn(allowed, name) || !allowed[name].test(value)) return;
  }
  return path.split('/')[2];
}

function publicResult(resource: string, value: ApiResponse<unknown>): boolean {
  if (!value || value.success !== true || value.data == null || 'maintenance' in value) return false;
  const items = Array.isArray(value.data) ? value.data : [value.data];
  return items.every(item => {
    if (!item || typeof item !== 'object') return false;
    if (resource === 'settings' && item.maintenance_mode === true) return false;
    if ('is_public' in item && ![true, 1, '1'].includes(item.is_public)) return false;
    if (resource === 'posts' || resource === 'projects') return [true, 1, '1'].includes(item.is_published);
    return true;
  });
}

type WorkerState = { client?: Client; connecting?: Promise<Client | undefined>; retryAfter: number };
const globals = globalThis as typeof globalThis & { portfolioWebValkey?: WorkerState };
const state: WorkerState = globals.portfolioWebValkey ??= { retryAfter: 0 };

// MULTI와 연결 초기화까지 제한한다. 전송이 끝난 명령은 큐 대기 시간에 포함되지 않는다.
async function bounded<T>(client: Client, request: Promise<T>): Promise<T | undefined> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('공개 캐시 응답 지연')), TIMEOUT_MS);
    });
    return await Promise.race([request, timeout]);
  } catch {
    state.retryAfter = Date.now() + 2000;
    if (client.isOpen) client.destroy();
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

async function getClient(port: number): Promise<Client | undefined> {
  if (state.client?.isReady) return state.client;
  if (state.connecting) return state.connecting;
  if (Date.now() < state.retryAfter) return;
  const client = createClient({
    socket: { host: '127.0.0.1', port, connectTimeout: TIMEOUT_MS, reconnectStrategy: false },
    commandOptions: { timeout: TIMEOUT_MS }, disableOfflineQueue: true, commandsQueueMaxLength: 256,
  });
  client.on('error', () => { state.retryAfter = Date.now() + 2000; });
  state.connecting = bounded(client, client.connect().then(() => client));
  try {
    state.client = await state.connecting;
    return state.client;
  } finally {
    state.connecting = undefined;
  }
}

// 저장 시작과 SET 사이에 버전이 달라진 응답은 재사용하거나 뒤늦게 덮어쓰지 않는다.
const publish = [
  "if redis.call('exists', KEYS[1]) == 1 then return 0 end",
  "if (redis.call('get', KEYS[2]) or '0') ~= ARGV[1] then return 0 end",
  "if KEYS[4] and (redis.call('get', KEYS[4]) or '0') ~= ARGV[4] then return 0 end",
  "redis.call('set', KEYS[3], ARGV[2], 'EX', ARGV[3])",
  "return 1",
].join('\n');

type Origin<T> = () => Promise<{ result: ApiResponse<T>; cacheable: boolean }>;

export async function publicContent<T>(
  path: string, url: URL, load: Origin<T>
): Promise<ApiResponse<T>> {
  const resource = publicResource(path, url);
  const port = Number(process.env.PORTFOLIO_VALKEY_PORT || (process.env.PORTFOLIO_WORKERS === '2' ? 6379 : 0));
  if (!resource || !Number.isInteger(port) || port < 1 || port > 65535 ||
      process.env.NEXT_PUBLIC_ISOLATED_PREVIEW === '1') return (await load()).result;

  if (process.env.NEXT_RUNTIME === 'nodejs') await connection();
  url.searchParams.sort();
  const key = 'portfolio:v1:web:' + resource + ':' + createHash('sha256').update(url.href).digest('hex');
  const client = await getClient(port).catch(() => undefined);
  if (!client) return (await load()).result;

  // 조회수는 해당 콘텐츠 종류의 버전만 바꾼다. 관리자 저장은 공통 버전을 바꾼다.
  const group = resource === 'posts' ? 'blog' : resource === 'projects' ? 'projects' : undefined;
  const scope = group ? [REVISION + ':' + group] : [];
  const snapshot = await bounded(client, client.multi().exists(EDITING).mGet([REVISION, ...scope]).get(key).execTyped());
  if (!snapshot || snapshot[0]) return (await load()).result;
  const revision = snapshot[1][0] ?? '0';
  const groupRevision = snapshot[1][1] ?? '0';
  const version = group ? revision + ':' + groupRevision : revision;
  if (snapshot[2]) {
    try {
      const cached = JSON.parse(snapshot[2]);
      if (cached.version === version && publicResult(resource, cached.result)) return cached.result;
    } catch { /* 손상된 항목은 원본 응답으로 교체한다. */ }
  }

  const { result, cacheable } = await load();
  if (!cacheable || !publicResult(resource, result)) return result;
  const entry = JSON.stringify({ version, result });
  if (Buffer.byteLength(entry) > MAX_ENTRY_BYTES) return result;
  const stored = await bounded(client, client.eval(publish, {
    keys: [EDITING, REVISION, key, ...scope], arguments: [revision, entry, String(TTL_SECONDS), groupRevision],
  }));
  return stored === 0 ? (await load()).result : result;
}
