import { useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { cn } from '../../lib/utils.js';

/*
 * Lightweight single-series charts (no chart library).
 * Marks follow a consistent spec: bars <= 24px thick, 4px rounded data-end,
 * square at the baseline, hairline recessive gridlines, one brand hue
 * (brand-600 light / brand-400 dark — both validated for contrast),
 * hover/focus tooltips and a table view for accessibility.
 */

function niceTicks(max) {
  if (max <= 0) return [0, 1];
  if (max <= 4) return Array.from({ length: max + 1 }, (_, i) => i);
  const rough = max / 3;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) || pow * 10;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: top / step + 1 }, (_, i) => i * step);
}

const fmt = new Intl.NumberFormat('en-IN');

function ChartFrame({ title, subtitle, table, children, empty }) {
  const [view, setView] = useState('chart');
  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p> : null}
        </div>
        {!empty ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setView((v) => (v === 'chart' ? 'table' : 'chart'))}
            aria-label={view === 'chart' ? 'Show as table' : 'Show as chart'}
          >
            {view === 'chart' ? <Table2 className="size-3.5" /> : <BarChart3 className="size-3.5" />}
            {view === 'chart' ? 'Table' : 'Chart'}
          </button>
        ) : null}
      </div>
      <div className="mt-4">{empty ? <p className="py-10 text-center text-sm text-slate-500">{empty}</p> : view === 'chart' ? children : table}</div>
    </section>
  );
}

function DataTable({ rows, labelHeader, valueHeader }) {
  return (
    <div className="max-h-64 overflow-auto">
      <table className="table">
        <thead>
          <tr>
            <th>{labelHeader}</th>
            <th className="text-right">{valueHeader}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key ?? row.label}>
              <td>{row.label}</td>
              <td className="text-right tabular-nums">{fmt.format(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Vertical columns over time. data: [{ label, value, key? }] */
export function ColumnChart({ title, subtitle, data, valueLabel = 'Count', labelHeader = 'Date', height = 180, emptyText }) {
  const [active, setActive] = useState(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const peakIndex = max > 0 ? data.findIndex((d) => d.value === max) : -1;
  const labelEvery = data.length > 8 ? 2 : 1;

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      empty={!data.length ? emptyText || 'No data yet' : null}
      table={<DataTable rows={data} labelHeader={labelHeader} valueHeader={valueLabel} />}
    >
      <div className="flex gap-2">
        {/* y-axis ticks */}
        <div className="relative w-6 shrink-0 text-right text-[11px] text-slate-500 tabular-nums dark:text-slate-400" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0" style={{ bottom: `${(t / top) * 100}%`, transform: 'translateY(50%)' }}>
              {fmt.format(t)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height }}>
            {ticks.map((t) => (
              <div
                key={t}
                className={cn('absolute inset-x-0 h-px', t === 0 ? 'bg-slate-300 dark:bg-slate-600' : 'bg-slate-100 dark:bg-slate-800')}
                style={{ bottom: `${(t / top) * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex items-end">
              {data.map((d, i) => (
                <div
                  key={d.key ?? d.label}
                  className="relative flex h-full flex-1 items-end justify-center outline-none"
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  tabIndex={0}
                  aria-label={`${d.label}: ${d.value} ${valueLabel.toLowerCase()}`}
                >
                  {i === peakIndex ? (
                    <span className="absolute text-[11px] font-semibold text-slate-700 dark:text-slate-200" style={{ bottom: `calc(${(d.value / top) * 100}% + 4px)` }}>
                      {fmt.format(d.value)}
                    </span>
                  ) : null}
                  <div
                    className={cn(
                      'w-full max-w-6 rounded-t-[4px] bg-brand-600 transition-opacity dark:bg-brand-400',
                      active !== null && active !== i && 'opacity-40'
                    )}
                    style={{ height: d.value ? `${(d.value / top) * 100}%` : 0, minHeight: d.value ? 2 : 0 }}
                  />
                  {active === i ? (
                    <div className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
                      <p className="font-semibold">{d.label}</p>
                      <p>
                        {fmt.format(d.value)} {valueLabel.toLowerCase()}
                      </p>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex text-[11px] text-slate-500 dark:text-slate-400">
            {data.map((d, i) => (
              // Count from the end so the latest point is always labelled; a label may
              // spill into the unlabelled neighbour slot instead of being truncated.
              <span key={d.key ?? d.label} className="flex min-w-0 flex-1 justify-center overflow-visible whitespace-nowrap">
                {(data.length - 1 - i) % labelEvery === 0 ? d.short || d.label : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    </ChartFrame>
  );
}

/** Horizontal ranked bars. data: [{ label, value, key? }] */
export function BarList({ title, subtitle, data, valueLabel = 'Value', labelHeader = 'Item', emptyText }) {
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      empty={!data.length ? emptyText || 'No data yet' : null}
      table={<DataTable rows={data} labelHeader={labelHeader} valueHeader={valueLabel} />}
    >
      <ul className="space-y-3">
        {data.map((d, i) => (
          <li
            key={d.key ?? d.label}
            className="relative grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 outline-none"
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            tabIndex={0}
            aria-label={`${d.label}: ${d.value} ${valueLabel.toLowerCase()}`}
          >
            <span className="truncate text-sm text-slate-600 dark:text-slate-300" title={d.label}>
              {d.label}
            </span>
            <div className="flex items-center gap-2">
              <div className="h-3 flex-1 border-l border-slate-300 dark:border-slate-600">
                <div
                  className={cn('h-full rounded-r-[4px] bg-brand-600 transition-opacity dark:bg-brand-400', active !== null && active !== i && 'opacity-40')}
                  style={{ width: `${(d.value / max) * 100}%`, minWidth: d.value ? 2 : 0 }}
                />
              </div>
              <span className="w-10 text-right text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">{fmt.format(d.value)}</span>
            </div>
            {active === i ? (
              <div className="pointer-events-none absolute -top-9 left-36 z-10 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
                <span className="font-semibold">{d.label}</span> · {fmt.format(d.value)} {valueLabel.toLowerCase()}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}
