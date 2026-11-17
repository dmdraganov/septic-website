'use client';

import { useRouter } from 'next/navigation';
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

export function OfficeChart({
  title,
  rows,
  series,
  line = false,
  unit,
}: {
  title: string;
  rows: ChartRow[];
  series: Series[];
  line?: boolean;
  unit?: string;
}) {
  const router = useRouter();
  if (!series.length || !rows.length)
    return <p className="office-empty">Пока нет данных для расчёта.</p>;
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
  return (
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
                  dot={false}
                  activeDot={({ cx, cy, index, fill }) => (
                    <g cursor="pointer" onClick={() => follow(item.key, index)}>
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
      <details className="office-chart-data">
        <summary aria-label={`Таблица данных: ${title}`}>
          Таблица данных
        </summary>
        <table className="office-table" role="table" aria-label={title}>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                Период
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
      </details>
    </>
  );
}
