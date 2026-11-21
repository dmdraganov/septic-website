'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type KeyboardEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Link from 'next/link';

type Series = { key: string; label: string };
export type ChartRow = {
  label: string;
  points: Record<string, number>;
  links: Record<string, string>;
};
const colors = [
  'var(--primary)',
  '#2457a6',
  '#8a4b0f',
  '#776091',
  '#387277',
  '#a14a56',
];
const linePatterns = ['', '6 3', '2 3', '10 4 2 4'];
const chartViews = [
  { value: 'chart', label: 'График' },
  { value: 'table', label: 'Таблица' },
] as const;
type ChartView = (typeof chartViews)[number]['value'];

export function OfficeChart({
  title,
  rows,
  series,
  line = false,
  unit,
  rowHeading = 'Период',
}: {
  title: string;
  rows: ChartRow[];
  series: Series[];
  line?: boolean;
  unit?: string;
  rowHeading?: string;
}) {
  const router = useRouter();
  const viewId = useId();
  const [view, setView] = useState<ChartView>('chart');
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const tabId = (value: ChartView) => viewId + '-' + value + '-tab';
  const panelId = (value: ChartView) => viewId + '-' + value + '-panel';

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = chartViews.length;
    let nextIndex;
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = (index + count - 1) % count;
        break;
      case 'ArrowRight':
        nextIndex = (index + 1) % count;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = count - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const next = chartViews[nextIndex].value;
    setView(next);
    document.getElementById(tabId(next))?.focus();
  }

  if (!series.length || !rows.length)
    return <p className="office-empty">Пока нет данных для расчёта.</p>;
  const selectedRow = selectedPeriod
    ? rows.find(({ label }) => label === selectedPeriod)
    : undefined;
  const data = rows.map(({ label, points }) => ({ label, ...points }));
  const parts = (
    <>
      <CartesianGrid vertical={false} stroke="var(--border)" />
      <XAxis
        dataKey="label"
        tickLine={false}
        minTickGap={24}
        tick={{ fontSize: 11, fill: 'var(--muted)' }}
      />
      <YAxis
        width={36}
        allowDecimals={Boolean(unit)}
        tickLine={false}
        tick={{ fontSize: 11, fill: 'var(--muted)' }}
      />
      <Tooltip />
      {series.length > 1 && <Legend />}
    </>
  );
  const follow = (key: string, index: number) => {
    const href = rows[index]?.links[key];
    if (href) router.push(href);
  };
  const chart = (
    <>
      <div className="office-chart" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {line ? (
            <LineChart data={data} accessibilityLayer={false}>
              {parts}
              {series.map((item, index) => (
                <Line
                  key={item.key}
                  dataKey={item.key}
                  name={item.label}
                  stroke={colors[index % colors.length]}
                  strokeWidth={2}
                  strokeDasharray={linePatterns[index % linePatterns.length]}
                  dot={rows.length === 1 ? { r: 4 } : false}
                  activeDot={({ cx, cy, index, fill }) => (
                    <g
                      cursor="pointer"
                      onClick={() => {
                        if (series.length === 1) follow(item.key, index);
                        else setSelectedPeriod(rows[index]?.label ?? null);
                      }}
                    >
                      <circle cx={cx} cy={cy} r={22} fill="transparent" />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={5}
                        fill={fill}
                        stroke="white"
                        pointerEvents="none"
                      />
                    </g>
                  )}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          ) : (
            <BarChart data={data} accessibilityLayer={false}>
              {parts}
              {series.map((item, index) => (
                <Bar
                  key={item.key}
                  dataKey={item.key}
                  name={item.label}
                  fill={colors[index % colors.length]}
                  maxBarSize={42}
                  cursor="pointer"
                  onClick={(_event, position) => follow(item.key, position)}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {selectedRow && (
        <div className="office-meta">
          <strong role="status">{selectedRow.label}</strong>
          {series.map(({ key, label }) =>
            selectedRow.links[key] ? (
              <Link href={selectedRow.links[key]} key={key}>
                {label}: {selectedRow.points[key] ?? 0}
              </Link>
            ) : (
              <span key={key}>
                {label}: {selectedRow.points[key] ?? 0}
              </span>
            )
          )}
        </div>
      )}
    </>
  );

  return (
    <>
      <div
        className="office-tabs"
        role="tablist"
        aria-label={`Представление данных «${title}»`}
      >
        {chartViews.map(({ value, label }, index) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={tabId(value)}
            aria-selected={view === value}
            aria-controls={panelId(value)}
            tabIndex={view === value ? 0 : -1}
            onClick={() => setView(value)}
            onKeyDown={(event) => moveTab(event, index)}
          >
            {label}
          </button>
        ))}
      </div>
      {chartViews.map(({ value }) => (
        <div
          key={value}
          className="office-chart-view"
          role="tabpanel"
          id={panelId(value)}
          aria-labelledby={tabId(value)}
          hidden={view !== value}
          tabIndex={0}
        >
          {view === value &&
            (value === 'chart' ? (
              chart
            ) : (
              <ChartTable
                title={title}
                rows={rows}
                series={series}
                unit={unit}
                rowHeading={rowHeading}
              />
            ))}
        </div>
      ))}
    </>
  );
}

function ChartTable({
  title,
  rows,
  series,
  unit,
  rowHeading,
}: {
  title: string;
  rows: ChartRow[];
  series: Series[];
  unit?: string;
  rowHeading: string;
}) {
  return (
    <table className="office-table" role="table" aria-label={title}>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            {rowHeading}
          </th>
          {series.map(({ key, label }) => (
            <th scope="col" role="columnheader" data-numeric key={key}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row, index) => (
          <tr role="row" key={index}>
            <th scope="row" role="rowheader">
              {row.label}
            </th>
            {series.map(({ key, label }) => (
              <td key={key} role="cell" data-numeric>
                <span className="office-table-label" aria-hidden>
                  {label}
                </span>
                {row.links[key] ? (
                  <Link
                    href={row.links[key]}
                    aria-label={`${row.label}, ${label}: ${row.points[key] ?? 0}${unit ? ' ' + unit : ''}`}
                  >
                    {row.points[key] ?? 0}
                    {unit ? ' ' + unit : ''}
                  </Link>
                ) : (
                  <span>
                    {row.points[key] ?? 0}
                    {unit ? ' ' + unit : ''}
                  </span>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
