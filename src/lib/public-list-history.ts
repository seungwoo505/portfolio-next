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

export function pushListPage(currentHref: string, nextHref: string) {
  replaceListQuery(currentHref);
  const next = withOtherParams(nextHref);
  window.history.pushState(null, '', next.pathname + next.search + next.hash);
}

export function listenForListHistory(
  path: string,
  sortLabels: Record<string, string>,
  defaultSort: string,
  restore: (query: ListQuery) => void,
) {
  if (typeof window === 'undefined' || window.location?.pathname !== path) return;

  const onPopState = () => {
    if (window.location.pathname !== path) return;
    const params = new URLSearchParams(window.location.search);
    restore(readListQuery({
      page: params.get('page') ?? undefined,
      q: params.get('q') ?? undefined,
      sort: params.get('sort') ?? undefined,
      filter: params.getAll('filter'),
      toggle: params.get('toggle') ?? undefined,
      reset: params.get('reset') ?? undefined,
    }, sortLabels, defaultSort));
  };

  window.addEventListener('popstate', onPopState);
  return () => window.removeEventListener('popstate', onPopState);
}
