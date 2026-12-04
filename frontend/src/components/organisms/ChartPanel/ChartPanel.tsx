import { cn } from '@/lib/utils';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, ChartNoAxesColumn } from 'lucide-react';
import { Cursor, Icon, Spinner } from '@/components/atoms';

export const CHART_RANGES = ['1h', '24h', '7j', '30j'] as const;
export type ChartRange = (typeof CHART_RANGES)[number];

export type ChartType = 'line' | 'area' | 'bar';

export const CHART_SERIES_COLORS = ['matrix', 'cyan', 'amber', 'danger'] as const;
export type ChartSeriesColor = (typeof CHART_SERIES_COLORS)[number];

const seriesStyles: Record<
  ChartSeriesColor,
  { stroke: string; fill: string; bar: string; swatch: string }
> = {
  matrix: {
    stroke: 'stroke-matrix',
    fill: 'fill-matrix/25',
    bar: 'fill-matrix/70',
    swatch: 'bg-matrix',
  },
  cyan: { stroke: 'stroke-cyan', fill: 'fill-cyan/25', bar: 'fill-cyan/70', swatch: 'bg-cyan' },
  amber: {
    stroke: 'stroke-amber',
    fill: 'fill-amber/25',
    bar: 'fill-amber/70',
    swatch: 'bg-amber',
  },
  danger: {
    stroke: 'stroke-danger',
    fill: 'fill-danger/25',
    bar: 'fill-danger/70',
    swatch: 'bg-danger',
  },
};

export interface ChartSeries {
  key: string;
  label: string;
  color?: ChartSeriesColor;
}

export type ChartDatum = Record<string, string | number>;

export interface ChartPanelProps {
  title: string;
  data: readonly ChartDatum[];
  series: readonly ChartSeries[];
  /** Clé de l'axe des abscisses. */
  xKey: string;
  type?: ChartType;
  range?: ChartRange;
  onRangeChange?: (range: ChartRange) => void;
  height?: number;
  loading?: boolean;
  unit?: string;
  emptyLabel?: string;
  className?: string;
}

const numberFormat = new Intl.NumberFormat('fr-FR');

const axisTick = {
  fill: 'rgb(var(--dws-mute-rgb))',
  fontSize: 10,
  fontFamily: 'var(--dws-font-mono)',
};

const tooltipStyle = {
  backgroundColor: 'rgb(var(--dws-surface-2-rgb))',
  border: '1px solid rgb(var(--dws-line-strong-rgb))',
  borderRadius: '2px',
  fontFamily: 'var(--dws-font-mono)',
  fontSize: '11px',
  color: 'rgb(var(--dws-ink-rgb))',
};

function resolveColor(series: ChartSeries, index: number): ChartSeriesColor {
  return series.color ?? CHART_SERIES_COLORS[index % CHART_SERIES_COLORS.length] ?? 'matrix';
}

/**
 * Panneau de graphique (ligne, aire, barres) avec sélecteur de période,
 * légende tokenisée et tableau de données accessible en alternative.
 * Les données arrivent exclusivement par props.
 */
export function ChartPanel({
  title,
  data,
  series,
  xKey,
  type = 'line',
  range,
  onRangeChange,
  height = 220,
  loading = false,
  unit,
  emptyLabel = 'aucune donnée sur la période',
  className,
}: ChartPanelProps) {
  const isEmpty = data.length === 0;
  const latest = data[data.length - 1];

  const chartProps = {
    data: [...data],
    margin: { top: 4, right: 8, bottom: 0, left: 0 },
  };

  return (
    <section
      aria-label={title}
      aria-busy={loading || undefined}
      className={cn('flex w-full flex-col rounded border border-line bg-surface', className)}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <Icon
          icon={type === 'bar' ? ChartNoAxesColumn : Activity}
          size="sm"
          color="matrix"
        />
        <h2 className="font-mono text-xs uppercase tracking-terminal text-ink">{title}</h2>
        {unit ? (
          <span className="font-mono text-2xs uppercase tracking-terminal text-mute">
            ({unit})
          </span>
        ) : null}

        <div role="group" aria-label="Période" className="ml-auto flex items-center gap-1">
          {CHART_RANGES.map((entry) => (
            <button
              key={entry}
              type="button"
              aria-pressed={range === entry}
              onClick={() => onRangeChange?.(entry)}
              className={cn(
                'rounded-sm border px-1.5 py-0.5 font-mono text-2xs uppercase',
                'transition-colors duration-fast outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
                range === entry
                  ? 'border-matrix/60 bg-matrix/10 text-matrix'
                  : 'border-transparent text-mute hover:text-ink',
              )}
            >
              {entry}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 px-1.5 pt-2">
        {loading ? (
          <div className="flex items-center justify-center" style={{ height }}>
            <Spinner label="Chargement du graphique" />
          </div>
        ) : isEmpty ? (
          <p
            className="flex items-center justify-center gap-1 font-mono text-xs text-mute"
            style={{ height }}
          >
            {emptyLabel} <Cursor />
          </p>
        ) : (
          <div aria-hidden="true" style={{ height }}>
            <ResponsiveContainer width="100%" height="100%">
              {type === 'bar' ? (
                <BarChart {...chartProps}>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="2 4"
                    stroke="rgb(var(--dws-line-rgb))"
                  />
                  <XAxis dataKey={xKey} tick={axisTick} tickLine={false} axisLine={false} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} width={38} />
                  <Tooltip contentStyle={tooltipStyle} />
                  {series.map((entry, index) => (
                    <Bar
                      key={entry.key}
                      dataKey={entry.key}
                      name={entry.label}
                      radius={[1, 1, 0, 0]}
                      className={seriesStyles[resolveColor(entry, index)].bar}
                    />
                  ))}
                </BarChart>
              ) : type === 'area' ? (
                <AreaChart {...chartProps}>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="2 4"
                    stroke="rgb(var(--dws-line-rgb))"
                  />
                  <XAxis dataKey={xKey} tick={axisTick} tickLine={false} axisLine={false} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} width={38} />
                  <Tooltip contentStyle={tooltipStyle} />
                  {series.map((entry, index) => {
                    const style = seriesStyles[resolveColor(entry, index)];
                    return (
                      <Area
                        key={entry.key}
                        type="monotone"
                        dataKey={entry.key}
                        name={entry.label}
                        strokeWidth={1.5}
                        className={cn(style.stroke, style.fill)}
                      />
                    );
                  })}
                </AreaChart>
              ) : (
                <LineChart {...chartProps}>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="2 4"
                    stroke="rgb(var(--dws-line-rgb))"
                  />
                  <XAxis dataKey={xKey} tick={axisTick} tickLine={false} axisLine={false} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} width={38} />
                  <Tooltip contentStyle={tooltipStyle} />
                  {series.map((entry, index) => (
                    <Line
                      key={entry.key}
                      type="monotone"
                      dataKey={entry.key}
                      name={entry.label}
                      strokeWidth={1.5}
                      dot={false}
                      className={seriesStyles[resolveColor(entry, index)].stroke}
                    />
                  ))}
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 px-3 py-2">
        <ul aria-label="Séries" className="flex flex-wrap items-center gap-3">
          {series.map((entry, index) => {
            const color = resolveColor(entry, index);
            const value = latest ? latest[entry.key] : undefined;
            return (
              <li key={entry.key} className="flex items-center gap-1.5 font-mono text-2xs">
                <span
                  aria-hidden="true"
                  className={cn('size-1.5 rounded-sm', seriesStyles[color].swatch)}
                />
                <span className="uppercase tracking-terminal text-mute">{entry.label}</span>
                <span className="tabular-nums text-ink/85">
                  {typeof value === 'number' ? numberFormat.format(value) : (value ?? '—')}
                </span>
              </li>
            );
          })}
        </ul>
        <span className="ml-auto font-mono text-2xs text-mute">
          {data.length} point{data.length > 1 ? 's' : ''}
        </span>
      </div>

      {!isEmpty && !loading ? (
        <table className="sr-only">
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">{xKey}</th>
              {series.map((entry) => (
                <th key={entry.key} scope="col">
                  {entry.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, rowIndex) => (
              <tr key={`${String(row[xKey])}-${rowIndex}`}>
                <th scope="row">{row[xKey]}</th>
                {series.map((entry) => (
                  <td key={entry.key}>{row[entry.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  );
}
