'use client';

import { useRouter } from 'next/navigation';
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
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
import tabsStyles from '@/shared/presentation/components/navigation/navigation-tabs.module.css';
import {
  readSessionValue,
  writeSessionValue,
} from '@/shared/presentation/lib/session-storage';

type Series = { key: string; label: string };
export type ChartRow = {
  label: string;
  points: Record<string, number>;
  links: Partial<Record<string, string>>;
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
const subscribe = () => () => {};

export function OfficeChart({
  id,
  title,
  rows,
  series,
  line = false,
  unit,
  rowHeading = 'Период',
}: {
  id: 'arrivals' | 'reasons';
  title: string;
  rows: ChartRow[];
  series: Series[];
  line?: boolean;
  unit?: string;
  rowHeading?: string;
}) {
  const router = useRouter();
  const viewId = useId();
  const storageKey = `office:dashboard:${id}:view`;
  const savedView = useSyncExternalStore(
    subscribe,
    () => readSessionValue(storageKey),
    () => null
  );
  const [currentView, setCurrentView] = useState<ChartView>();
  const view = currentView ?? (savedView === 'table' ? 'table' : 'chart');
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const [touchTooltip, setTouchTooltip] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef<HTMLDivElement>(null);
  const hasSelection = selectedPeriod !== null;
  const tabId = (value: ChartView) => viewId + '-' + value + '-tab';
  const panelId = (value: ChartView) => viewId + '-' + value + '-panel';

  useEffect(() => {
    if (!hasSelection) return;

    function dismissOutside({ target }: globalThis.PointerEvent) {
      if (
        target instanceof Node &&
        !chartRef.current?.contains(target) &&
        !selectionRef.current?.contains(target)
      ) {
        setSelectedPeriod(null);
      }
    }

    function dismissOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setSelectedPeriod(null);
      }
    }

    document.addEventListener('pointerdown', dismissOutside, true);
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside, true);
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [hasSelection]);

  function selectView(next: ChartView) {
    writeSessionValue(storageKey, next === 'table' ? next : null);
    setCurrentView(next);
    if (next === 'table') setSelectedPeriod(null);
  }

  function trackPointer({ pointerType }: PointerEvent<HTMLDivElement>) {
    setTouchTooltip(pointerType === 'touch');
  }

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
    selectView(next);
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
        minTickGap={line ? 48 : 24}
        tick={{ fontSize: 13, fill: 'var(--muted)' }}
      />
      <YAxis
        width={36}
        allowDecimals={Boolean(unit)}
        tickLine={false}
        tick={{ fontSize: 13, fill: 'var(--muted)' }}
      />
      <Tooltip
        trigger={touchTooltip ? 'click' : 'hover'}
        active={touchTooltip && !hasSelection ? false : undefined}
      />
      {series.length > 1 && <Legend itemSorter={null} />}
    </>
  );
  const follow = (key: string, index: number) => {
    const href = rows[index]?.links[key];
    if (href) router.push(href);
  };
  const chart = (
    <>
      <p className="office-chart-hint">
        {line
          ? 'Выберите дату, чтобы открыть заявки.'
          : 'Нажмите на столбец или выберите число в таблице, чтобы открыть заявки.'}
      </p>
      <div
        ref={chartRef}
        className="office-chart"
        data-line={line || undefined}
        aria-hidden="true"
        onPointerEnter={line ? trackPointer : undefined}
        onPointerDown={line ? trackPointer : undefined}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {line ? (
            <LineChart
              data={data}
              accessibilityLayer={false}
              onClick={({
                activeLabel,
                activeTooltipIndex,
                isTooltipActive,
              }) => {
                if (!isTooltipActive || typeof activeLabel !== 'string') return;
                const href =
                  series.length === 1
                    ? rows[Number(activeTooltipIndex)]?.links[series[0].key]
                    : undefined;
                if (href) router.push(href);
                else setSelectedPeriod(activeLabel);
              }}
            >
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
                  activeDot={{ r: 5 }}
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
        <div className="office-chart-selection" ref={selectionRef}>
          <strong role="status">{selectedRow.label}</strong>
          <ul
            className="office-meta"
            aria-label={
              line ? 'Заявки по источникам' : 'Заявки по причине закрытия'
            }
          >
            {series.map((item) => (
              <li key={item.key}>
                <ChartValue
                  row={selectedRow}
                  item={item}
                  unit={unit}
                  showLabel
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );

  return (
    <>
      <div
        className={`office-tabs ${tabsStyles.tabs}`}
        role="tablist"
        aria-label={`Представление данных «${title}»`}
      >
        {chartViews.map(({ value, label }, index) => (
          <button
            key={value}
            className={tabsStyles.tab}
            type="button"
            role="tab"
            id={tabId(value)}
            aria-selected={view === value}
            aria-controls={panelId(value)}
            tabIndex={view === value ? 0 : -1}
            onClick={() => selectView(value)}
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
          onKeyDown={(event) => {
            if (value !== 'chart' || event.target !== event.currentTarget)
              return;
            const index = rows.findIndex(
              ({ label }) => label === selectedPeriod
            );
            let next;
            switch (event.key) {
              case 'Home':
                next = 0;
                break;
              case 'End':
                next = rows.length - 1;
                break;
              case 'ArrowLeft':
                next = index < 0 ? rows.length - 1 : Math.max(0, index - 1);
                break;
              case 'ArrowRight':
                next = Math.min(rows.length - 1, index + 1);
                break;
              case 'Enter':
                if (index >= 0 && series.length === 1)
                  follow(series[0].key, index);
                else selectionRef.current?.querySelector('a')?.focus();
                return;
              default:
                return;
            }
            event.preventDefault();
            setSelectedPeriod(rows[next].label);
          }}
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

function ChartValue({
  row,
  item,
  unit,
  showLabel,
}: {
  row: ChartRow;
  item: Series;
  unit?: string;
  showLabel?: boolean;
}) {
  const number = row.points[item.key] ?? 0;
  const count = unit ? `${number} ${unit}` : String(number);
  const href = row.links[item.key];
  const content = showLabel ? `${item.label}: ${count}` : count;
  return href && number > 0 ? (
    <Link
      href={href}
      prefetch={false}
      aria-label={`Открыть заявки: ${row.label}, ${item.label} — ${count}`}
    >
      {content}
    </Link>
  ) : (
    <span>{content}</span>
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
    <table className="office-chart-table" aria-label={title}>
      <thead>
        <tr>
          <th scope="col">{rowHeading}</th>
          {series.map(({ key, label }) => (
            <th scope="col" key={key}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            {series.map((item) => (
              <td key={item.key}>
                <ChartValue row={row} item={item} unit={unit} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
