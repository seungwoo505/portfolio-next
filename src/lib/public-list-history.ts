import { readListQuery, type ListQuery } from './public-content-list';

export function pushListPage(currentHref: string, nextHref: string) {
  const { history, location } = window;
  const current = new URL(currentHref, location.href);
  if (current.pathname === location.pathname && current.search !== location.search) {
    // Preserve the active criteria and scroll position on the entry Back will restore.
    history.replaceState(null, '', `${current.pathname}${current.search}${location.hash}`);
  }
  history.pushState(null, '', nextHref);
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
