import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from './ui';
import styles from './charts.module.scss';

/** Rounds a maximum up to a "nice" axis end: 1, 2, 2.5, 5 × 10ⁿ. */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export interface LinePoint {
  label: string;
  /** Full description for tooltip/table, e.g. "Mon 3 Nov". */
  longLabel: string;
  value: number;
  previous: number;
}

/**
 * Current period (solid) against the previous one (dashed): told apart by line style and legend, not colour alone.
 * Hover or arrow keys move a crosshair with a tooltip.
 */
export function LineChart({ points, format, summary, height = 240 }: { points: LinePoint[]; format(v: number): string; summary: string; height?: number }) {
  const [wrap, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const pad = { top: 12, right: 12, bottom: 28, left: 64 };
  const w = Math.max(0, width - pad.left - pad.right);
  const h = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(1, ...points.map((p) => Math.max(p.value, p.previous))));
  const x = (i: number) => pad.left + (points.length <= 1 ? w / 2 : (i / (points.length - 1)) * w);
  const y = (v: number) => pad.top + h - (v / max) * h;
  const path = (key: 'value' | 'previous') => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join('');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(w / 80))));

  const pick = (clientX: number, rect: DOMRect) => {
    if (points.length === 0) return;
    const rel = (clientX - rect.left - pad.left) / Math.max(1, w);
    setActive(Math.max(0, Math.min(points.length - 1, Math.round(rel * (points.length - 1)))));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') setActive((a) => Math.min(points.length - 1, (a ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setActive((a) => Math.max(0, (a ?? points.length) - 1));
    else if (e.key === 'Escape') setActive(null);
    else return;
    e.preventDefault();
  };
  const point = active !== null ? points[active] : null;

  return (
    <div className={styles.lineWrap} ref={wrap}>
      <ul className={styles.legend}>
        <li>
          <span className={styles.swatchLine} /> This period
        </li>
        <li>
          <span className={cx(styles.swatchLine, styles.swatchDashed)} /> Previous period
        </li>
      </ul>
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-labelledby={`${id}-summary`}
          tabIndex={0}
          className={styles.svg}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          <desc id={`${id}-summary`}>{summary} Use the arrow keys to read single days.</desc>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={pad.left + w} y1={y(t)} y2={y(t)} className={styles.grid} />
              <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className={styles.axis}>
                {format(t)}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            (i % labelEvery === 0 && points.length - 1 - i >= labelEvery * 0.6) || i === points.length - 1 ? (
              <text key={i} x={x(i)} y={height - 8} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} className={styles.axis}>
                {p.label}
              </text>
            ) : null,
          )}
          <path d={path('previous')} className={styles.previous} />
          <path d={path('value')} className={styles.current} />
          {point ? (
            <g>
              <line x1={x(active!)} x2={x(active!)} y1={pad.top} y2={pad.top + h} className={styles.crosshair} />
              <circle cx={x(active!)} cy={y(point.previous)} r={4} className={styles.dotPrev} />
              <circle cx={x(active!)} cy={y(point.value)} r={4.5} className={styles.dot} />
            </g>
          ) : (
            points.length > 0 && <circle cx={x(points.length - 1)} cy={y(points.at(-1)!.value)} r={4} className={styles.dot} />
          )}
        </svg>
      ) : (
        <div style={{ height }} />
      )}
      {point ? (
        <div
          className={styles.tooltip}
          style={{ left: Math.min(Math.max(x(active!), 90), width - 90), top: Math.max(0, y(Math.max(point.value, point.previous)) - 8) }}
          aria-live="polite"
        >
          <b>{point.longLabel}</b>
          <span>
            <i className={styles.tipSolid} /> {format(point.value)}
          </span>
          <span className={styles.tipMuted}>
            <i className={styles.tipDashed} /> {format(point.previous)} before
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** Horizontal bars with the value and share written next to each one (direct labels, no legend needed). */
export function BarList({ rows, format, colour }: { rows: Array<{ key: string; label: ReactNode; value: number; share?: number; colour?: string }>; format(v: number): string; colour?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className={styles.bars}>
      {rows.map((r) => (
        <li key={r.key}>
          <div className={styles.barHead}>
            <span>{r.label}</span>
            <span className="tabular">
              <b>{format(r.value)}</b>
              {r.share !== undefined ? <span className={styles.share}>{(r.share * 100).toFixed(1)}%</span> : null}
            </span>
          </div>
          <div className={styles.track} aria-hidden="true">
            <span style={{ width: `${(r.value / max) * 100}%`, background: r.colour ?? colour ?? 'var(--a-waid)' }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Tiny trend line for KPI tiles: shape only, with an emphasised last point. Decorative; the tile has the numbers. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - ((v - min) / span) * 24]);
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={styles.spark} aria-hidden="true">
      <polyline points={pts.map((p) => p.join(',')).join(' ')} />
      <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r="2.5" />
    </svg>
  );
}

/** A chart with a "View as table" switch, so every chart has a non-visual equivalent. */
export function ChartCard({ title, id, chart, table, summary }: { title: string; id: string; chart: ReactNode; table: ReactNode; summary?: string }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={styles.chartCard} aria-labelledby={id}>
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className={styles.toggle} aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
          {asTable ? 'View as chart' : 'View as table'}
        </button>
      </header>
      {summary ? <p className={styles.summary}>{summary}</p> : null}
      {asTable ? <div className={styles.tableScroll}>{table}</div> : chart}
    </section>
  );
}
