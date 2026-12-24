import { useState } from 'react';
import { ArrowDown, ChevronLeft, ChevronRight, Eye, FileText, Folder, Globe2, UsersRound } from 'lucide-react';
import {
  chartCounts, chartGroup, countryName, dailySeries, deviceName, formatNumber, fullDate, liveLabels, localTime, logLabels, pageName, sourceName,
  type Group, type IpReport, type Report,
} from './report';
import { VisitChart } from './VisitChart';

function Totals({ data }: { data: Report }) {
  const cards = data.dataset === 'legacy' ? [
    { label: '고유 IP', count: data.selected.uniqueIps, unit: '개', Icon: Globe2 },
    { label: '조회 요청', count: data.selected.requests, unit: '건', Icon: Eye },
    { label: '블로그', count: data.pages.reduce((n, row) => n + (row.key.startsWith('/blog/') ? row.requests : 0), 0), unit: '건', Icon: FileText },
    { label: '프로젝트', count: data.pages.reduce((n, row) => n + (row.key.startsWith('/projects/') ? row.requests : 0), 0), unit: '건', Icon: Folder },
  ] : [
    { label: '오늘 방문자', count: data.todayStats.visitors, unit: '명', Icon: UsersRound },
    { label: '오늘 조회수', count: data.todayStats.views, unit: '회', Icon: Eye },
    { label: '누적 방문자', count: data.total.visitors, unit: '명', Icon: UsersRound },
    { label: '누적 조회수', count: data.total.views, unit: '회', Icon: Eye },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {cards.map(({ label, count, unit, Icon }) => (
        <div key={label} className="rounded-xl border border-[var(--border)] p-4 sm:p-5">
          <dt className="flex items-center justify-between gap-1 text-sm font-medium text-[var(--muted)]">
            {label}
            <Icon aria-hidden className={unit === '명' || unit === '개' ? 'size-4 text-teal-700 dark:text-teal-400' : 'size-4 text-indigo-600 dark:text-indigo-400'} />
          </dt>
          <dd className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            {formatNumber(count)}<span className="ml-1 text-sm font-normal text-[var(--muted)]">{unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

type RowsProps = {
  labels?: typeof liveLabels;
  title: string;
  label: string;
  rows: Group[];
  name: (key: string) => string;
  select?: (key: string) => void;
  selected?: string;
  hint?: string;
};

function Rows({ title, label, labels = liveLabels, rows, name, select, selected, hint }: RowsProps) {
  const [size, setSize] = useState(7);
  const max = Math.max(...rows.map(row => row.views), 1);
  return (
    <section className="min-w-0 rounded-xl border border-[var(--border)] p-4 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{hint}</p>}
      {rows.length ? (
        <table className="mt-3 table-fixed text-right" aria-label={title}>
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th scope="col" className="py-2 text-left">{label}</th>
              <th scope="col" className="w-[24%] py-2">{labels.audience}</th>
              <th scope="col" className="w-[24%] py-2">{labels.views}</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, size).map(row => (
              <tr key={row.key} className="border-b border-[var(--border)] last:border-0">
                <td className="relative py-1 text-left">
                  {!select && <div aria-hidden className="absolute inset-y-1.5 left-0 rounded bg-teal-600/[.09] dark:bg-teal-300/10" style={{ width: `${row.views / max * 100}%` }} />}
                  {select ? (
                    <button type="button" onClick={() => select(row.key)} aria-pressed={selected === row.key}
                      className="flex min-h-11 w-full items-center gap-2 text-left font-medium text-[var(--accent)] hover:underline aria-pressed:font-bold">
                      {label === '국가' && <span className="rounded border border-[var(--border)] px-1 py-0.5 font-mono text-xs text-[var(--muted)]">{row.key}</span>}
                      {name(row.key)}
                    </button>
                  ) : <span className="relative block px-2 py-3 leading-5">{name(row.key)}</span>}
                </td>
                <td className="py-3 pl-1">{formatNumber(row.visitors)}</td>
                <td className="py-3 pl-1 font-medium">{formatNumber(row.views)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="py-8 text-center text-sm text-[var(--muted)]">기록이 없습니다.</p>}
      {rows.length > size && (
        <button type="button" className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 rounded-lg bg-[var(--surface-soft)] text-sm font-medium hover:underline"
          onClick={() => setSize(size + 14)}>{title} 더 보기 <ArrowDown className="size-4" /></button>
      )}
    </section>
  );
}

export function Summary({ data, onDay, onCountry }: {
  data: Report; onDay: (day: string) => void; onCountry: (code: string) => void;
}) {
  const days = dailySeries(data);
  const legacy = data.dataset === 'legacy';
  const labels = legacy ? logLabels : liveLabels;
  return (
    <div className="space-y-5 tabular-nums">
      <Totals data={data} />
      <VisitChart days={days} selected={chartCounts(data.selected)} legacy={legacy} />
      {legacy && <p className="text-sm leading-6 text-[var(--muted)]">고유 IP는 각 집계 범위에서 같은 주소를 한 번만 셉니다. 한 주소를 여러 사람이 쓰거나 한 사람이 여러 주소를 쓸 수 있습니다.</p>}
      <div className="grid gap-5 xl:grid-cols-2">
        <Rows title="일자별 통계" label="날짜" labels={labels} rows={days.slice().reverse()} name={fullDate} select={onDay}
          hint="날짜를 선택하면 해당 일자의 기록만 표시합니다." />
        <Rows title="국가별 통계" label="국가" labels={labels} rows={data.countries.map(chartGroup)} name={countryName} select={onCountry}
          selected={data.country} hint="선택한 기간의 모든 국가를 비교합니다. 접속 IP와 MaxMind GeoLite2로 국가를 추정합니다." />
      </div>
      <Rows title={legacy ? '페이지별 조회 요청' : '페이지별 조회수'} label="페이지" labels={labels} rows={data.pages.map(chartGroup)} name={pageName} />
      {!legacy && (
        <>
          <div className="grid gap-5 xl:grid-cols-2">
            <Rows title="유입 경로" label="경로" rows={data.sources} name={sourceName} />
            <Rows title="기기별 통계" label="기기" rows={data.devices} name={deviceName} />
          </div>
          <p className="text-xs leading-5 text-[var(--muted)]">순방문자는 같은 브라우저의 쿠키를 기준으로 각 기간에 한 번씩 집계합니다. 오늘과 누적 수치는 국가 필터만 반영합니다.</p>
        </>
      )}
    </div>
  );
}

export function IpTable({ data, onPage }: { data: IpReport; onPage: (page: number) => void }) {
  return (
    <section className="rounded-xl border border-[var(--border)] p-4 tabular-nums sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold"><Globe2 aria-hidden className="size-4" />{data.dataset === 'legacy' ? 'IP별 조회 요청' : 'IP별 방문 기록'}</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">최고 관리자에게만 표시합니다. 각 조회 시점부터 30일이 지나면 IP를 삭제하고 통계는 유지합니다.</p>
      {data.rows.length === 0 && <p className="py-12 text-center text-sm text-[var(--muted)]">선택한 조건에 보관 중인 IP가 없습니다.</p>}
      <ul className="mt-4 divide-y divide-[var(--border)]">
        {data.rows.map(row => (
          <li key={row.country + row.ip} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0">
              <p className="break-all font-mono text-sm font-semibold">{row.ip}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">{countryName(row.country)} · {data.dataset === 'legacy' ? '최근 요청' : '최근 방문'} <time dateTime={row.lastSeen}>{localTime(row.lastSeen)}</time></p>
            </div>
            {'requests' in row ? <p className="text-sm">조회 요청 <strong>{formatNumber(row.requests)}건</strong></p> : (
              <p className="flex gap-4 text-sm"><span>방문자 <strong>{formatNumber(row.visitors)}명</strong></span><span>조회수 <strong>{formatNumber(row.views)}회</strong></span></p>
            )}
          </li>
        ))}
      </ul>
      {(data.page > 1 || data.hasNext) && (
        <nav aria-label="접속 IP 페이지" className="mt-4 flex items-center justify-center gap-5 text-sm">
          <button type="button" className="flex min-h-11 items-center gap-1 disabled:opacity-40" onClick={() => onPage(data.page - 1)} disabled={data.page === 1}><ChevronLeft className="size-4" />이전</button>
          {data.page}페이지
          <button type="button" className="flex min-h-11 items-center gap-1 disabled:opacity-40" onClick={() => onPage(data.page + 1)} disabled={!data.hasNext}>다음<ChevronRight className="size-4" /></button>
        </nav>
      )}
    </section>
  );
}
