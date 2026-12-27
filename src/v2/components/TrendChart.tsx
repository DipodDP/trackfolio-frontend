"use client";
import { useState } from "react";

export interface Mark { at: string; label: string; color: string }

/** One value over time; the reading under the pointer is shown above the line. */
export function TrendChart({ dates, values, format, name, marks = [], level }: { dates: string[]; values: number[]; format: (v: number) => string; name: string; marks?: Mark[]; level?: { value: number; label: string } }) {
  const [at, setAt] = useState<number | null>(null);
  const seen = level && level.value < Math.max(...values) * 1.6 ? [...values, level.value] : values;
  const lo = Math.min(...seen), hi = Math.max(...seen), pad = (hi - lo || Math.abs(hi) * 0.01 || 1) * 0.08;
  const x = (i: number) => (dates.length < 2 ? 50 : (i / (dates.length - 1)) * 100);
  const y = (v: number) => ((hi + pad - v) / (hi - lo + 2 * pad)) * 100;
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const near = marks.map((m) => ({ ...m, i: Math.max(0, dates.findIndex((d) => d >= m.at)) }));
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(dates.length - 1, Math.round(((e.clientX - box.left) / box.width) * (dates.length - 1)))));
  };
  const short = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" }).replace(" г.", "");
  return (
    <figure>
      <figcaption className="num mb-1 min-h-5 text-xs text-text-secondary">{at === null ? "" : <>{short(dates[at])}: <b className="text-text-primary">{format(values[at])}</b>{near.filter((m) => m.i === at).map((m) => ` · ${m.label}`)}</>}</figcaption>
      <div className="relative h-36 touch-pan-y sm:h-44" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}
        role="img" aria-label={`${name}: с ${short(dates[0])} по ${short(dates[dates.length - 1])}, было ${format(values[0])}, стало ${format(values[values.length - 1])}`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <polygon points={`0,100 ${points} 100,100`} fill="var(--c-channel)" opacity={0.1} />
          {seen !== values && level && <line x1={0} x2={100} y1={y(level.value)} y2={y(level.value)} stroke="var(--text-secondary)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
          <polyline points={points} fill="none" stroke="var(--c-channel)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {at !== null && <line x1={x(at)} x2={x(at)} y1={0} y2={100} stroke="var(--text-secondary)" vectorEffect="non-scaling-stroke" />}
        </svg>
        {seen !== values && level && <span className="absolute right-0 -translate-y-full text-xs text-text-secondary" style={{ top: `${y(level.value)}%` }}>{level.label}</span>}
        {near.map((m, k) => <span key={k} title={m.label} className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card" style={{ left: `${x(m.i)}%`, top: `${y(values[m.i])}%`, background: m.color }} />)}
      </div>
      <div className="num mt-1 flex justify-between text-xs text-text-secondary"><span>{short(dates[0])}</span><span>{short(dates[dates.length - 1])}</span></div>
    </figure>
  );
}
