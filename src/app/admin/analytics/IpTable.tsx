import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Globe2 } from 'lucide-react';
import { countryName, formatNumber, isSitePath, localTime, pageName, visitTime, type IpPages, type IpReport } from './report';

type PagerProps = { data: Pick<IpReport, 'page' | 'hasNext'>; onPage: (page: number) => void };

function Pager({ data: { page, hasNext }, onPage, label }: PagerProps & { label: string }) {
  if (page === 1 && !hasNext) return null;
  return (
    <nav aria-label={label} className="mt-4 flex items-center justify-center gap-5 text-sm">
      <button type="button" className="flex min-h-11 items-center gap-1 disabled:opacity-40" onClick={() => onPage(page - 1)} disabled={page === 1}><ChevronLeft className="size-4" />이전</button>
      {page}페이지
      <button type="button" className="flex min-h-11 items-center gap-1 disabled:opacity-40" onClick={() => onPage(page + 1)} disabled={!hasNext}>다음<ChevronRight className="size-4" /></button>
    </nav>
  );
}

export function PageRecords({ data, onPage }: PagerProps & { data: IpPages }) {
  const legacy = data.dataset === 'legacy';
  return (
    <>
      {data.rows.length === 0 && <p role="status" className="py-6 text-sm text-[var(--muted)]">조회할 수 있는 페이지 기록이 없습니다.</p>}
      <ol className="mt-3 divide-y divide-[var(--border)]">
        {data.rows.map(row => {
          const title = row.title || pageName(row.path) || '알 수 없는 페이지';
          const kind = row.path.startsWith('/blog/') ? '블로그' : row.path.startsWith('/projects/') ? '프로젝트' : '일반';
          return (
            <li key={'position' in row ? row.position : row.path} className="flex items-start gap-3 py-3 text-sm">
              {'position' in row && <span className="mt-0.5 min-w-5 text-right text-xs text-[var(--muted)]">{row.position}.</span>}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  {row.available && isSitePath(row.path) ? (
                    <a href={row.path} target="_blank" rel="noopener noreferrer"
                      className="min-w-0 font-semibold text-[var(--accent)] [overflow-wrap:anywhere] hover:underline">
                      {title}&nbsp;<ExternalLink aria-hidden className="inline size-3.5" /><span className="sr-only">새 탭에서 열기</span>
                    </a>
                  ) : <span className="min-w-0 [overflow-wrap:anywhere]">{title} · 공개 종료</span>}
                  {'count' in row && <strong className="shrink-0">{formatNumber(row.count)}{legacy ? '건' : '회'}</strong>}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted)]">
                  <span>{kind}</span>
                  <time dateTime={row.at}>{visitTime(row.at)}</time>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <Pager data={data} onPage={onPage} label="페이지 내역 이동" />
    </>
  );
}

export function IpTable({ data, onPage, renderDetails }: PagerProps & { data: IpReport; renderDetails: (recordId: number) => ReactNode }) {
  const [open, setOpen] = useState<number | null>(null);
  const legacy = data.dataset === 'legacy';
  return (
    <section className="rounded-xl border border-[var(--border)] p-4 tabular-nums sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold"><Globe2 aria-hidden className="size-4" />{legacy ? 'IP별 조회 요청' : 'IP별 방문 기록'}</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">IP를 선택하면 페이지별 횟수와 시간순 기록을 볼 수 있습니다. 같은 IP를 여러 사람이 사용할 수 있습니다.</p>
      <p className="text-xs leading-5 text-[var(--muted)]">최고 관리자에게만 표시합니다. 각 조회 시점부터 30일이 지나면 IP를 삭제하고 통계는 유지합니다.</p>
      {data.rows.length === 0 && <p className="py-12 text-center text-sm text-[var(--muted)]">선택한 조건에 보관 중인 IP가 없습니다.</p>}
      <ul className="mt-4 divide-y divide-[var(--border)]">
        {data.rows.map(row => {
          const expanded = open === row.recordId;
          const action = expanded ? '접기' : '페이지 보기';
          const id = 'ip-details-' + row.recordId;
          return (
            <li key={row.recordId} className="min-w-0">
              <button type="button" aria-label={row.ip + ' ' + action} aria-expanded={expanded} aria-controls={expanded ? id : undefined}
                aria-describedby={`ip-recent-${row.recordId} ip-counts-${row.recordId}`}
                className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-lg py-4 text-left hover:text-[var(--accent)]"
                onClick={() => setOpen(expanded ? null : row.recordId)}>
                <span className="min-w-0">
                  <span className="block break-all font-mono text-sm font-semibold">{row.ip}</span>
                  <span id={'ip-recent-' + row.recordId} className="mt-1 block text-xs text-[var(--muted)]">{countryName(row.country)} · {legacy ? '최근 요청' : '최근 방문'} <time dateTime={row.lastSeen}>{localTime(row.lastSeen)}</time></span>
                </span>
                <span className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm sm:w-auto">
                  <span id={'ip-counts-' + row.recordId} className="flex flex-wrap gap-x-3">
                    {'requests' in row ? <span>조회 요청 <strong>{formatNumber(row.requests)}건</strong></span> : (
                      <><span>방문자 <strong>{formatNumber(row.visitors)}명</strong></span><span>조회수 <strong>{formatNumber(row.views)}회</strong></span></>
                    )}
                  </span>
                  <span className="flex items-center gap-1 text-xs font-semibold text-[var(--accent)]">{action}<ChevronDown aria-hidden className="size-4 group-aria-expanded:rotate-180" /></span>
                </span>
              </button>
              {expanded && <div id={id} className="mb-4">{renderDetails(row.recordId)}</div>}
            </li>
          );
        })}
      </ul>
      <Pager data={data} onPage={onPage} label="접속 IP 페이지" />
    </section>
  );
}
