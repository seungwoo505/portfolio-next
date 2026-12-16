import { readListQuery, type ListQuery } from './public-content-list';

const listParams = new Set(['page', 'q', 'sort', 'filter', 'toggle', 'reset']);

function withOtherParams(href: string) {
  const url = new URL(href, window.location.href);
  new URLSearchParams(window.location.search).forEach((value, key) => {
    if (!listParams.has(key)) url.searchParams.append(key, value);
  });
  return url;
}

export function replaceListQuery(currentHref: string) {
  if (typeof window === 'undefined' || !window.location?.href) return;
  const { history, location } = window;
  const current = withOtherParams(currentHref);
  if (current.pathname === location.pathname && current.search !== location.search) {
    history.replaceState(null, '', `${current.pathname}${current.search}${location.hash}`);
  }
}

export function pushListPage(currentHref: string, nextHref: string, label?: string) {
  replaceListQuery(currentHref);
  if (label) {
    const { history } = window;
    history.replaceState({ ...history.state, listFocus: { label } }, '', window.location.href);
  }
  const next = withOtherParams(nextHref);
  const state = next.hash ? { listFocus: { heading: next.hash.slice(1) } } : null;
  window.history.pushState(state, '', next.pathname + next.search + next.hash);
}

export function listDetailLink(href: string, part: 'cover' | 'title' | 'action') {
  const id = `list-${part}-${href}`;
  return {
    id,
    href,
    prefetch: false,
    onNavigate() {
      const { history } = window;
      const filtersOpen = Boolean(document.querySelector('[data-list-filter-toggle][aria-expanded="true"]'));
      history.replaceState({ ...history.state, listFocus: { detail: id, filtersOpen, scrollY: window.scrollY } }, '');
    },
  };
}

// 상세에서 돌아올 때는 popstate 이후에 목록이 다시 마운트될 수 있다.
export function restoreDetailFocus() {
  if (typeof window === 'undefined') return;
  const saved = window.history?.state?.listFocus;
  if (!saved?.detail) return;
  const frame = window.requestAnimationFrame(() => {
    const active = document.activeElement;
    const link = document.getElementById(saved.detail);
    if (!link || window.history.state?.listFocus?.detail !== saved.detail) return;
    const atResults = active?.matches('h2') && active.id === window.location.hash.slice(1);
    if (active !== document.body && active?.id !== 'main-content' && !atResults) return;
    link.focus({ preventScroll: true });
    if (atResults && Number.isFinite(saved.scrollY)) {
      window.scrollTo({ top: saved.scrollY, behavior: 'instant' });
    }
  });
  return () => window.cancelAnimationFrame(frame);
}

function locationQuery(sortLabels: Record<string, string>, defaultSort: string) {
  const params = new URLSearchParams(window.location.search);
  return readListQuery({
    page: params.get('page') ?? undefined,
    q: params.get('q') ?? undefined,
    sort: params.get('sort') ?? undefined,
    filter: params.getAll('filter'),
    toggle: params.get('toggle') ?? undefined,
    reset: params.get('reset') ?? undefined,
  }, sortLabels, defaultSort);
}

// 상세 복귀 시 최초 서버 응답으로 방문 기록의 검색 조건을 덮어쓰지 않는다.
export function restoredListQuery(path: string, sortLabels: Record<string, string>, defaultSort: string) {
  if (typeof window === 'undefined' || window.location?.pathname !== path || !window.history?.state?.listFocus?.detail) return;
  return locationQuery(sortLabels, defaultSort);
}

export function listenForListHistory(
  path: string,
  sortLabels: Record<string, string>,
  defaultSort: string,
  restore: (query: ListQuery) => void,
) {
  if (typeof window === 'undefined' || window.location?.pathname !== path) return;

  let frame: number | undefined;
  const onPopState = (event: PopStateEvent) => {
    if (frame !== undefined) {
      window.cancelAnimationFrame(frame);
      frame = undefined;
    }
    if (window.location.pathname !== path) return;
    restore(locationQuery(sortLabels, defaultSort));

    const focus = event?.state?.listFocus;
    if (!focus) return;
    // 목록이 다시 그려지면 브라우저가 복원한 스크롤 위치를 유지한 채 초점만 돌려준다.
    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      const target = focus.heading
        ? document.getElementById(focus.heading)
        : Array.from(document.querySelectorAll<HTMLAnchorElement>('.pagination-control a'))
          .find(link => link.getAttribute('aria-label') === focus.label);
      target?.focus({ preventScroll: true });
    });
  };

  window.addEventListener('popstate', onPopState);
  return () => {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    window.removeEventListener('popstate', onPopState);
  };
}
