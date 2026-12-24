import { useId, useState, type PointerEvent } from 'react';
import { formatNumber, fullDate, liveLabels, logLabels, shortDate, type Counts, type Group } from './report';

const visitorsColor = 'text-teal-700 dark:text-teal-400';
const viewsColor = 'text-indigo-600 dark:text-indigo-400';
const axisNumber = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });

function scale(max: number) {
  const step = Math.max(1, max / 4);
  const unit = 10 ** Math.floor(Math.log10(step));
  return Math.ceil(step / unit) * unit * 4;
}

function Plot({ rows, labels }: { rows: Group[]; labels: typeof liveLabels }) {
  const [hover, setHover] = useState<number | null>(null);
  const fillId = useId();
  const last = rows.length - 1;
  const ceiling = scale(Math.max(...rows.map(row => row.views)));
  const x = (index: number) => index / last * 100;
  const y = (value: number) => (1 - value / ceiling) * 100;
  const points = (key: keyof Counts) => rows.map((row, i) => `${x(i)},${y(row[key])}`).join(' ');
  const ticks = Math.min(last, 6);
  const active = hover !== null && hover <= last ? rows[hover] : null;
  const current = active ?? rows[last];

  function show(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const index = Math.round((event.clientX - rect.left) / rect.width * last);
    setHover(Math.min(last, Math.max(0, index)));
  }

  return (
    <div className="relative mt-8 mb-7 ml-12 mr-4 h-44 select-none has-focus-visible:ring-2 has-focus-visible:ring-[var(--accent)] sm:h-52"
      onPointerMove={show} onPointerDown={show} onPointerLeave={() => setHover(null)}>
      {[0, 1, 2, 3, 4].map(i => (
        <div key={i} aria-hidden className="absolute w-full border-t border-dashed border-[var(--border)]" style={{ top: `${i * 25}%` }}>
          <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-2 text-xs text-[var(--muted)]">{axisNumber.format((4 - i) * ceiling / 4)}</span>
        </div>
      ))}
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1" className={visitorsColor}>
            <stop offset="0%" stopColor="currentColor" stopOpacity=".16" />
            <stop offset="100%" stopColor="currentColor" stopOpacity=".015" />
          </linearGradient>
        </defs>
        <polygon points={`0,100 ${points('visitors')} 100,100`} fill={`url(#${fillId})`} />
        <polyline points={points('views')} className={viewsColor} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <polyline points={points('visitors')} className={visitorsColor} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: ticks + 1 }, (_, tick) => {
        const i = Math.round(tick * last / ticks);
        const hide = ticks > 3 && tick !== 0 && tick !== ticks && tick !== Math.round(ticks / 2);
        return <span aria-hidden key={i} className={`absolute top-full mt-3 -translate-x-1/2 whitespace-nowrap text-xs text-[var(--muted)] ${hide ? 'hidden sm:inline' : ''}`}
          style={{ left: `${x(i)}%` }}>{shortDate(rows[i].key)}</span>;
      })}
      <input aria-label={labels === logLabels ? '일자별 조회 요청' : '일자별 방문 통계'} type="range" min={0} max={last} value={hover ?? last}
        aria-valuetext={`${current.key} ${labels.audience} ${current.visitors}${labels.unit} ${labels.views} ${current.views}${labels.times}`}
        className="absolute inset-0 h-full w-full cursor-crosshair touch-pan-y opacity-0"
        onChange={event => setHover(Number(event.target.value))}
        onFocus={() => setHover(current => current ?? last)} onBlur={() => setHover(null)} />
      {active && hover !== null && (
        <div className="pointer-events-none absolute inset-y-0 border-l border-dashed border-zinc-400" style={{ left: `${x(hover)}%` }}>
          {(['visitors', 'views'] as const).map(key => (
            <span key={key} className={`absolute -ml-px size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] bg-current ${key === 'views' ? viewsColor : visitorsColor}`}
              style={{ top: `${y(active[key])}%` }} />
          ))}
          <div className={`absolute top-0 w-32 rounded-lg bg-zinc-900 p-3 text-xs text-white shadow-md dark:bg-zinc-100 dark:text-zinc-900 ${x(hover) > 50 ? 'right-2' : 'left-2'}`}>
            <p className="mb-2 font-semibold">{fullDate(active.key)}</p>
            <p className="flex justify-between">{labels.audience} <strong>{formatNumber(active.visitors)}{labels.unit}</strong></p>
            <p className="mt-1 flex justify-between">{labels.views} <strong>{formatNumber(active.views)}{labels.times}</strong></p>
          </div>
        </div>
      )}
    </div>
  );
}

export function VisitChart({ days, selected, legacy }: { days: Group[]; selected: Counts; legacy: boolean }) {
  const labels = legacy ? logLabels : liveLabels;
  return (
    <section className="rounded-xl border border-[var(--border)] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{legacy ? '조회 요청 추이' : '방문 추이'}</h2>
          {days.length > 0 && <p className="mt-1 text-xs text-[var(--muted)]">
            {fullDate(days[0].key)}{days.length > 1 && ' – ' + fullDate(days[days.length - 1].key)}
          </p>}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span className="flex items-center gap-2"><span className={`size-2.5 rounded-full bg-current ${visitorsColor}`} />{legacy ? labels.audience : '순방문자'} <strong>{formatNumber(selected.visitors)}{labels.unit}</strong></span>
          <span className="flex items-center gap-2"><span className={`size-2.5 rounded-full bg-current ${viewsColor}`} />{labels.views} <strong>{formatNumber(selected.views)}{labels.times}</strong></span>
        </div>
      </div>
      {selected.views === 0 ? (
        <p className="py-12 text-center text-sm text-[var(--muted)]">{legacy ? '선택한 조건에 해당하는 조회 요청이 없습니다.' : '선택한 조건에 해당하는 방문 기록이 없습니다.'}</p>
      ) : days.length === 1 ? (
        <div className="mt-6 space-y-3" aria-hidden>
          <div className={`h-3 rounded-full bg-current ${visitorsColor}`} style={{ width: `${selected.visitors / selected.views * 100}%` }} />
          <div className={`h-3 rounded-full bg-current ${viewsColor}`} />
        </div>
      ) : <Plot rows={days} labels={labels} />}
    </section>
  );
}
