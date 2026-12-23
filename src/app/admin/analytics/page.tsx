'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, RefreshCw, ShieldCheck } from 'lucide-react';
import { usePermission, useRole } from '@/contexts/AdminContext';
import { authApi } from '@/lib/api';
import { AdminErrorState } from '../components/AdminState';
import { IpTable, Summary } from './Breakdowns';
import { countryName, periods, type Filter, type IpReport, type Period, type Report } from './report';

const pill = 'min-h-11 flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] aria-pressed:bg-[var(--accent)] aria-pressed:text-[var(--surface)] sm:flex-none';
const field = 'h-11 min-w-0 max-w-full rounded-lg border border-[var(--field-border)] bg-[var(--surface)] px-3 text-sm';

function useReport<T>(endpoint: string, filter: Filter, refresh: number, page?: number) {
  const [result, setResult] = useState<{ filter: Filter; refresh: number; page?: number; data: T | null }>();
  useEffect(() => {
    let current = true;
    const { country, ...range } = filter;
    const params = { ...range, ...(country && { country }), ...(page && { page }) };
    authApi.get<T>(endpoint, params).then(response => {
      if (current) setResult({ filter, refresh, page, data: response.success && response.data ? response.data : null });
    }).catch(() => {
      if (current) setResult({ filter, refresh, page, data: null });
    });
    return () => { current = false; };
  }, [endpoint, filter, refresh, page]);
  const ready = result?.filter === filter && result.refresh === refresh && result.page === page;
  return { data: ready ? result.data : undefined, previous: result?.data };
}

function Pending({ failed, retry }: { failed: boolean; retry: () => void }) {
  return failed ? <AdminErrorState title="통계를 불러오지 못했습니다" onRetry={retry} compact />
    : <div role="status" className="grid min-h-56 place-items-center text-sm text-[var(--muted)]">방문 기록을 불러오고 있습니다.</div>;
}

function IpView({ filter, refresh, retry }: { filter: Filter; refresh: number; retry: () => void }) {
  const [page, setPage] = useState(1);
  const { data } = useReport<IpReport>('/admin/analytics/ips', filter, refresh, page);
  return data ? <IpTable data={data} onPage={next => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }} /> : <Pending failed={data === null} retry={retry} />;
}

function DateForm({ from, to, today, onApply }: { from: string; to: string; today: string; onApply: (from: string, to: string) => void }) {
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (start && end && start <= end && end <= today) onApply(start, end);
  };
  return (
    <form className="mt-3 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap" onSubmit={submit}>
      <label className="grid min-w-0 gap-1.5 text-sm">시작일
        <input className={field} type="date" required value={start} min="1970-01-02" max={end || today} onChange={e => setStart(e.target.value)} />
      </label>
      <label className="grid min-w-0 gap-1.5 text-sm">종료일
        <input className={field} type="date" required value={end} min={start} max={today} onChange={e => setEnd(e.target.value)} />
      </label>
      <button className="action-primary col-span-2 min-h-11 rounded-lg px-5 text-sm font-semibold" type="submit">기간 적용</button>
    </form>
  );
}

function Analytics({ canViewIps }: { canViewIps: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [filter, setFilter] = useState<Filter>({ period: '7d', country: '' });
  const [custom, setCustom] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [ips, setIps] = useState(false);
  const { data, previous } = useReport<Report>('/admin/analytics', filter, refresh);
  const report = data ?? previous;
  const countries = new Set(report?.countries.map(row => row.key));
  if (filter.country) countries.add(filter.country);
  const retry = () => setRefresh(value => value + 1);
  const showSummary = () => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const setCountry = (code: string) => setFilter({ ...filter, country: code });
  const setPeriod = (period: Period) => {
    setCustom(period === 'custom');
    if (period !== 'custom') setFilter({ period, country: filter.country });
  };
  const setRange = (from: string, to: string) => {
    setCustom(true);
    setFilter({ from, to, period: 'custom', country: filter.country });
  };

  return (
    <section className="admin-section space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 ref={heading} tabIndex={-1}>방문 통계</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--muted)]"><CalendarDays aria-hidden className="size-3.5" />한국 시간 기준</p>
        </div>
        <div className="flex items-center gap-2">
          {canViewIps && (
            <button type="button" aria-pressed={ips} onClick={() => setIps(!ips)}
              className="flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-sm font-medium hover:bg-[var(--surface-soft)] aria-pressed:text-[var(--accent)]">
              <ShieldCheck className="size-4" />{ips ? '통계 요약' : '접속 IP'}
            </button>
          )}
          <button type="button" className="grid size-11 place-items-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-soft)]"
            onClick={retry} title="새로고침" aria-label="통계 새로고침"><RefreshCw className="size-4" /></button>
        </div>
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap gap-1 rounded-xl bg-[var(--surface-soft)] p-1 sm:flex-none" role="group" aria-label="조회 기간">
            {(Object.keys(periods) as Period[]).map(period => (
              <button type="button" key={period} className={pill} aria-pressed={filter.period === period}
                aria-expanded={period === 'custom' ? custom : undefined} onClick={() => setPeriod(period)}>{periods[period]}</button>
            ))}
          </div>
          <select aria-label="국가 선택" className={`${field} w-full sm:w-44`} value={filter.country} onChange={event => setCountry(event.target.value)}>
            <option value="">전체 국가</option>
            {[...countries].map(code => <option key={code} value={code}>{countryName(code)}</option>)}
          </select>
        </div>
        {custom && report && <DateForm key={filter.from + '/' + filter.to} from={filter.from ?? report.from ?? report.daily[0]?.key ?? report.today}
          to={filter.to ?? report.to} today={report.today} onApply={setRange} />}
      </div>
      {ips && canViewIps ? (
        <IpView key={JSON.stringify(filter)} filter={filter} refresh={refresh} retry={retry} />
      ) : data ? (
        <Summary data={data}
          onDay={day => { setRange(day, day); showSummary(); }}
          onCountry={code => { setCountry(filter.country === code ? '' : code); showSummary(); }} />
      ) : <Pending failed={data === null} retry={retry} />}
    </section>
  );
}

export default function AnalyticsPage() {
  const allowed = usePermission('dashboard.read');
  const canViewIps = useRole('super_admin');
  if (!allowed) return <AdminErrorState title="방문 통계 조회 권한이 없습니다" description="대시보드 조회 권한이 필요합니다." />;
  return <Analytics canViewIps={canViewIps} />;
}
