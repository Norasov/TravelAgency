import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Графики отчётов на тёмной поверхности #0E2238. Цвета рядов проверены валидатором палитры
 * (светлота, различимость при дальтонизме, контраст ≥ 3:1): бирюзовый и оранжевый.
 * Сетка и оси — приглушённые, линии 2 px, точки 8 px; подсказка — при наведении и стрелками с клавиатуры.
 */
export const SERIES = ['#1FB0C4', '#E76624'] as const;
const GRID = '#2C4259';
const INK = '#B8C8D8';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** «Круглые» деления оси: 1, 2, 2.5, 5 × 10ⁿ. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

export interface Series {
  name: string;
  values: number[];
}

export function LineChart({ labels, series, format, short, label }: { labels: string[]; series: Series[]; format: (n: number) => string; short: (n: number) => string; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 260;
  const pad = { top: 16, right: series.length > 1 ? 128 : 40, bottom: 32, left: 64 };
  const ticks = niceTicks(Math.max(1, ...series.flatMap((s) => s.values)));
  const top = ticks[ticks.length - 1];
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const x = (i: number) => pad.left + (labels.length > 1 ? (i / (labels.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  // Подписи концов линий не должны налезать друг на друга.
  const ends = series.map((s, k) => ({ k, y: y(s.values[s.values.length - 1] ?? 0) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
  const endY = Object.fromEntries(ends.map((e) => [e.k, e.y]));
  const every = Math.max(1, Math.ceil(labels.length / Math.max(1, Math.floor(plotW / 64))));

  const pick = (clientX: number, rect: DOMRect) => {
    if (labels.length === 1) return 0;
    const i = Math.round(((clientX - rect.left - pad.left) / plotW) * (labels.length - 1));
    return Math.min(labels.length - 1, Math.max(0, i));
  };

  return (
    <div ref={ref} className="relative">
      {series.length > 1 ? (
        <ul className="mb-3 flex flex-wrap gap-5 font-body text-body-sm text-dark-on-surface-variant">
          {series.map((s, k) => (
            <li key={s.name} className="flex items-center gap-2">
              <span className="h-0.5 w-5 rounded-full" style={{ background: SERIES[k] }} aria-hidden />
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          tabIndex={0}
          className="block touch-none outline-none focus-visible:ring-2 focus-visible:ring-sky-accent"
          onPointerMove={(e) => setHover(pick(e.clientX, e.currentTarget.getBoundingClientRect()))}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            setHover((h) => Math.min(labels.length - 1, Math.max(0, (h ?? (e.key === 'ArrowLeft' ? labels.length : -1)) + (e.key === 'ArrowLeft' ? -1 : 1))));
          }}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.left} x2={pad.left + plotW} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth={1} />
              <text x={pad.left - 10} y={y(v)} dy="0.32em" textAnchor="end" fill={INK} fontSize={12} className="tabular-nums">
                {short(v)}
              </text>
            </g>
          ))}
          {labels.map((l, i) =>
            i % every === 0 || i === labels.length - 1 ? (
              <text key={l} x={x(i)} y={height - 10} textAnchor="middle" fill={INK} fontSize={12}>
                {l}
              </text>
            ) : null,
          )}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + plotH} stroke={INK} strokeOpacity={0.5} strokeWidth={1} /> : null}
          {series.map((s, k) => (
            <g key={s.name}>
              <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={SERIES[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {s.values.map((v, i) =>
                labels.length === 1 || hover === i ? <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={SERIES[k]} stroke="#0E2238" strokeWidth={2} /> : null,
              )}
              {series.length > 1 ? (
                <text x={x(s.values.length - 1) + 10} y={endY[k]} dy="0.32em" fill="#E5EEF5" fontSize={12}>
                  {s.name}
                </text>
              ) : null}
            </g>
          ))}
        </svg>
      ) : (
        <div style={{ height }} />
      )}
      {hover !== null && width > 0 ? (
        <Tip x={Math.min(width - 180, Math.max(0, x(hover) - 90))}>
          <p className="font-label text-label-md">{labels[hover]}</p>
          {series.map((s, k) => (
            <p key={s.name} className="flex items-center gap-2 tabular-nums">
              <span className="size-2 rounded-full" style={{ background: SERIES[k] }} aria-hidden />
              {series.length > 1 ? `${s.name}: ` : ''}
              {format(s.values[hover] ?? 0)}
            </p>
          ))}
        </Tip>
      ) : null}
    </div>
  );
}

function Tip({ x, children }: { x: number; children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute top-0 w-[180px] rounded-field border border-dark-outline-variant bg-dark-surface-container-high px-3 py-2 font-body text-body-sm shadow-lg" style={{ left: x }} role="status">
      {children}
    </div>
  );
}

export interface Bar {
  id: string;
  label: string;
  value: number;
  note?: string;
}

/** Горизонтальные столбцы по убыванию: подпись слева, значение у конца столбца, подробности — в подсказке. */
export function BarList({ items, format, label }: { items: Bar[]; format: (n: number) => string; label: string }) {
  const max = Math.max(1, ...items.map((b) => b.value));
  return (
    <ul className="flex flex-col gap-2" aria-label={label}>
      {items.map((b) => (
        <li key={b.id} tabIndex={0} className="group relative grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-3 rounded-field px-1 py-1 outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-sky-accent">
          <span className="truncate font-body text-body-md" title={b.label}>
            {b.label}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            <span className="h-3 rounded-r-[4px]" style={{ width: `${Math.max(1, (b.value / max) * 75)}%`, background: SERIES[0] }} aria-hidden />
            <span className="whitespace-nowrap font-body text-body-sm tabular-nums text-dark-on-surface">{format(b.value)}</span>
          </span>
          {b.note ? (
            <span className="pointer-events-none absolute right-0 top-full z-10 mt-1 hidden rounded-field border border-dark-outline-variant bg-dark-surface-container-high px-3 py-2 font-body text-body-sm shadow-lg group-hover:block group-focus-visible:block">
              {b.label}: {b.note}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
