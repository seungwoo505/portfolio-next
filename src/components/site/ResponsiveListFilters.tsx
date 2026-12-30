'use client';
import { defaultCopy, formatCount, type PageCopy } from '@/lib/site-content';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import './responsive-list-filters.css';

interface Props { copy?: PageCopy; id: string; selectedFilters: readonly (string | undefined)[]; sortLabel: string; hasSearch?: boolean; children: ReactNode; }
export default function ResponsiveListFilters({ copy = defaultCopy, id, selectedFilters, sortLabel, hasSearch = true, children }: Props) {
  const selectedCount = selectedFilters.length;
  const first = selectedFilters.find(Boolean);
  const summary = !selectedCount ? copy.filterAll
    : !first ? formatCount(copy.filtersSelection, selectedCount)
    : selectedCount === 1 ? first : `${first} 외 ${formatCount(copy.filtersCount, selectedCount - 1)}`;
  const [panel, setPanel] = useState<'closed' | 'open' | 'restored'>('closed');
  const open = panel !== 'closed';
  const [desktop, setDesktop] = useState<boolean | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [search, sort, filters] = Children.toArray(children);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    if (window.history?.state?.listFocus?.filtersOpen) setPanel('restored');
    const update = () => setDesktop(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return <div className="list-filter-grid" data-has-search={hasSearch}>
    <div className="list-filter-search">{search}</div>
    <div className="list-filter-mobile-summary">
      <button ref={toggle} type="button" data-list-filter-toggle aria-expanded={open} aria-controls={id}
        aria-label={`${copy.filtersLabel} ${open ? copy.filtersClose : copy.filtersOpen}${selectedCount ? ` (${formatCount(copy.filtersSelectedLabel, selectedCount)})` : ''}`}
        className="filter-chip" onClick={() => setPanel(open ? 'closed' : 'open')}>
        {copy.filtersLabel}
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="list-filter-chevron" data-open={open}><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <p className="muted-text min-w-0 text-xs [overflow-wrap:anywhere]">{sortLabel} · {summary}</p>
    </div>
    <div id={id} data-list-filter-panel data-open={open} data-restored={panel === 'restored'} className="list-filter-panel" inert={!open && desktop === false}
      onKeyDown={event => {
        if (event.key !== 'Escape' || desktop || !open) return;
        event.preventDefault(); event.stopPropagation(); setPanel('closed'); toggle.current?.focus();
      }}>
      <div className="list-filter-body"><div className="list-filter-sort">{sort}</div><div className="list-filter-tags">{filters}</div></div>
    </div>
  </div>;
}

interface ListResultsStatusProps {
  ready: boolean;
  itemLabel: string;
  unit?: string;
  pageUnit?: string;
  count: number;
  sortLabel: string;
  searchQuery: string;
  selectedFilters: readonly string[];
  page?: number;
}

export function ListResultsStatus({ ready, itemLabel, unit = defaultCopy.projectsUnit, pageUnit = defaultCopy.pageUnit, count, sortLabel, searchQuery, selectedFilters, page = 1 }: ListResultsStatusProps) {
  const criteria = JSON.stringify([sortLabel, searchQuery.trim(), selectedFilters]);
  const lastAnnouncedCriteria = useRef(criteria);
  const lastAnnouncedPage = useRef(page);
  const [announcement, setAnnouncement] = useState<{ criteria: string; text: string } | null>(null);

  useEffect(() => {
    const criteriaChanged = criteria !== lastAnnouncedCriteria.current;
    const pageChanged = page !== lastAnnouncedPage.current;
    if (!ready || (!criteriaChanged && !pageChanged)) return;

    // Wait until rapid input settles while keeping visible results up to date.
    const timeout = setTimeout(() => {
      lastAnnouncedCriteria.current = criteria;
      lastAnnouncedPage.current = page;
      const pageText = pageChanged ? `${page}${pageUnit}. ` : '';
      setAnnouncement({ criteria: `${criteria}:${page}`, text: `${pageText}${itemLabel} ${count}${unit}. ${sortLabel}.` });
    }, 250);
    return () => clearTimeout(timeout);
  }, [ready, criteria, itemLabel, unit, count, sortLabel, page, pageUnit]);

  return <p role="status" aria-atomic="true" className="sr-only">
    {/* New criteria can produce the same count and sort label. */}
    {announcement && <span key={announcement.criteria}>{announcement.text}</span>}
  </p>;
}

interface EmptyListProps {
  copy?: PageCopy;
  href: '/blog' | '/projects';
  filtered: boolean;
  hasSearch: boolean;
}

export function EmptyList({ href, filtered, hasSearch, copy = defaultCopy }: EmptyListProps) {
  const blog = href === '/blog';
  return (
    <div className="surface-card px-6 py-12 text-center sm:py-16">
      {filtered ? (
        <>
          <h3 className="text-lg font-semibold">{blog ? copy.blogNoResults : copy.projectsNoResults}</h3>
          <p className="muted-text mt-3">{hasSearch ? copy.listNoMatch : copy.listFilterHint}</p>
          <a href={href} className="action-secondary mt-5">{copy.listReset}</a>
        </>
      ) : (
        <>
          <h3 className="text-lg font-semibold">{blog ? copy.blogEmpty : copy.projectsEmpty}</h3>
          <p className="muted-text mt-3">{blog ? copy.blogEmptyHint : copy.projectsEmptyHint}</p>
        </>
      )}
    </div>
  );
}
