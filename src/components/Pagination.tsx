'use client';

import { defaultCopy } from '@/lib/site-content';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  pageUnit?: string;
  navigationLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
  currentPage: number;
  totalPages: number;
  getPageHref: (page: number) => string;
  onPageChange?: (page: number, label: string) => void;
  className?: string;
}

const ACTIVE_STYLES = 'bg-teal-50 text-teal-800 ring-1 ring-teal-600/20 dark:bg-teal-950 dark:text-teal-200';
const DEFAULT_STYLES = 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white';
const CONTROL_STYLES = 'px-3 py-2 rounded-lg text-sm font-medium transition-colors';

export default function Pagination({ previousLabel = defaultCopy.listPrev, nextLabel = defaultCopy.listNext,
  pageUnit = defaultCopy.pageUnit, navigationLabel = defaultCopy.pageNavigation, currentPage, totalPages, getPageHref, onPageChange, className = '' }: PaginationProps) {
  if (totalPages <= 1) return null;

  const visiblePages = 5;
  const start = Math.max(1, Math.min(currentPage - 2, totalPages - visiblePages + 1));
  const end = Math.min(totalPages, start + visiblePages - 1);

  function pageLink(page: number, label: string, children: ReactNode, icon = false) {
    const current = !icon && page === currentPage;
    const styles = `${CONTROL_STYLES} ${icon ? 'flex items-center' : ''}`;
    if (page < 1 || page > totalPages) {
      return <button type="button" disabled className={`${styles} text-slate-400 cursor-not-allowed`}>{children}</button>;
    }

    return <a key={page} href={getPageHref(page)} aria-label={label} aria-current={current ? 'page' : undefined}
      className={`${styles} ${current ? ACTIVE_STYLES : DEFAULT_STYLES}`}
      onClick={event => {
        if (!onPageChange || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (!current) onPageChange(page, label);
      }}>{children}</a>;
  }

  const ellipsis = <span aria-hidden="true" className="px-2 py-2 text-slate-500 dark:text-slate-400">...</span>;
  const pageNumber = (page: number) => pageLink(page, `${page} ${pageUnit}`, page);

  return <nav aria-label={navigationLabel} className={`pagination-control flex flex-wrap items-center justify-center gap-1 border-t border-zinc-200 pt-8 dark:border-zinc-800 ${className}`}>
    {pageLink(currentPage - 1, previousLabel, <><ChevronLeft aria-hidden="true" className="w-4 h-4 mr-1" />{previousLabel}</>, true)}
    {start > 1 && pageNumber(1)}
    {start > 2 && ellipsis}
    {Array.from({ length: end - start + 1 }, (_, index) => pageNumber(start + index))}
    {end < totalPages - 1 && ellipsis}
    {end < totalPages && pageNumber(totalPages)}
    {pageLink(currentPage + 1, nextLabel, <>{nextLabel}<ChevronRight aria-hidden="true" className="w-4 h-4 ml-1" /></>, true)}
  </nav>;
}
