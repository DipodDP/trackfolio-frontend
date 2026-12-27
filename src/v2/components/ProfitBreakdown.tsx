"use client";
import { useId, useRef } from "react";
import type { Position } from "@/v2/lib/api";
import { isBond, pct, rub } from "@/v2/lib/words";

const tone = (v: number) => (Math.round(v) > 0 ? "text-[var(--good)]" : Math.round(v) < 0 ? "text-[var(--bad)]" : "text-text-secondary");

/** What the profit is made of. */
export function ProfitBreakdown({ p }: { p: Position }) {
  const invested = p.cost * p.quantity;
  const rows: [string, number, number?][] = [[isBond(p.kind) ? "Цена вместе с НКД" : "Изменение цены", p.unrealized, invested ? p.unrealized / invested : 0]];
  if (Math.round(p.realized)) rows.push([isBond(p.kind) ? "Купоны, продажи, комиссии" : "Дивиденды, продажи, комиссии", p.realized]);
  const all = rows.length > 1 ? [...rows, ["Всего", p.profit, p.profit_share] as const] : rows;
  return (
    <dl className="num space-y-2 text-sm">
      {all.map(([title, value, share]) => (
        <div key={title} className={`flex justify-between gap-4 ${title === "Всего" ? "border-t border-border pt-2 font-bold text-text-primary" : "text-text-secondary"}`}>
          <dt>{title}</dt><dd className={`whitespace-nowrap font-medium ${tone(value)}`}>{rub(value, true)}{share !== undefined && ` (${pct(share, 2, true)})`}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The profit in the table. The breakdown opens on hover, on touch and on the keyboard by a press. */
export function Profit({ p }: { p: Position }) {
  const box = useRef<HTMLDivElement>(null), id = useId(), up = p.profit > 0, down = p.profit < 0;
  const hide = () => box.current?.matches(":popover-open") && box.current.hidePopover();
  const show = ({ currentTarget }: { currentTarget: HTMLElement }) => {
    const el = box.current!, at = currentTarget.getBoundingClientRect();
    if (!el.matches(":popover-open")) el.showPopover(); // the top layer: the frame of the table does not cut it
    el.style.left = `${Math.max(8, at.right - el.offsetWidth)}px`;
    el.style.top = `${at.bottom + el.offsetHeight + 8 > innerHeight ? at.top - el.offsetHeight - 4 : at.bottom + 4}px`;
    addEventListener("scroll", hide, { once: true, capture: true });
  };
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-controls={id} onClick={show} onPointerEnter={(e) => e.pointerType === "mouse" && show(e)} onPointerLeave={(e) => e.pointerType === "mouse" && hide()} className={`text-right font-medium ${tone(p.profit)}`}>
        {rub(p.profit, true)}
        <span className="mt-1 flex items-center justify-end gap-1 text-xs"><span aria-hidden className="material-symbols-outlined !text-sm !leading-none">{up ? "trending_up" : down ? "trending_down" : "trending_flat"}</span>{pct(p.profit_share, 2, true)}</span>
      </button>
      <div ref={box} id={id} popover="auto" role="dialog" aria-label={`Из чего сложилась прибыль: ${p.name}`} className="inset-auto m-0 w-80 max-w-[calc(100vw-1rem)] whitespace-normal rounded-lg border border-border bg-card p-3 text-left shadow-lg">
        <p className="mb-2 border-b border-border pb-1 text-sm font-bold text-text-primary">Из чего сложилась прибыль</p>
        <ProfitBreakdown p={p} />
      </div>
    </>
  );
}
