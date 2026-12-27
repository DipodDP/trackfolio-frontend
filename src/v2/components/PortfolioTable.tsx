"use client";
// The best of two tables. From the main app: badges, order by type, target share, profit arrows, way to the goal, the checkbox.
// From the prototype: the name first, OFZ apart from corporate bonds, what the plan does, everything fits without scrolling.
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/Progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Overview, Position } from "@/v2/lib/api";
import { useRemembered } from "@/v2/lib/store";
import { CLASSES, fate, isAimed, pct, price, rub } from "@/v2/lib/words";
import { EditTargetsDialog } from "./EditTargetsDialog";
import { Profit } from "./ProfitBreakdown";

const TYPES = [{ label: "Облигация", color: "bg-warning" }, { label: "Фонд", color: "bg-coral" }, { label: "Акция", color: "bg-primary" }]; // in the order of the main app
const typeOf = (p: Position) => (p.kind === "shares" ? 2 : p.kind === "funds" || p.kind === "cash" ? 1 : 0);
const wide = "hidden whitespace-nowrap text-right md:table-cell", second = "mt-1 block text-xs font-normal text-text-secondary";

type Row = Position & { type: number; planned: number };
const gap = (p: Row) => (p.target === null ? -1 : Math.abs(p.weight - p.target));
const SORTS = {
  type: (a, b) => a.type - b.type || b.weight - a.weight, // as in the main app
  name: (a, b) => a.name.localeCompare(b.name, "ru"),
  value: (a, b) => b.value - a.value,
  profit: (a, b) => b.profit - a.profit,
  gap: (a, b) => gap(b) - gap(a),
  progress: (a, b) => +isAimed(b) - +isAimed(a) || b.target_progress - a.target_progress,
} satisfies Record<string, (a: Row, b: Row) => number>;
type Sort = keyof typeof SORTS;

/** `full`: the screen of the portfolio with the search, the sorting and the profit on a phone. Without it, the table of Mission Control. */
export function PortfolioTable({ data, full = false }: { data: Overview; full?: boolean }) {
  const pick = useRemembered((s) => s.set);
  const [asked, setAsked] = useState("");
  const [{ by, back }, setSort] = useState<{ by: Sort; back: boolean }>({ by: "type", back: false });
  const [hideZero, setHideZero] = useState(false); // on in the main app, but it would hide exactly the papers that the plan sells
  const [edited, setEdited] = useState<string | null>(null), editedPaper = data.positions.find((p) => p.figi === edited);
  const rows = data.positions
    .map((p) => ({ ...p, type: typeOf(p), planned: p.target === null ? p.value : p.target * data.total }))
    .filter((p) => (!hideZero || p.target === null || p.target > 0.0005) && `${p.ticker} ${p.name}`.toLowerCase().includes(asked.trim().toLowerCase()))
    .sort((a, b) => SORTS[by](a, b) * (back ? -1 : 1));
  /** A heading that sorts, only on the screen of the portfolio. The second press turns the order round, the third gives the usual one back. */
  const head = (title: React.ReactNode, key: Sort, className: string) => (
    <TableHead className={className} aria-sort={full && by === key ? ((key === "name") === back ? "descending" : "ascending") : undefined}>
      {full ? <button type="button" onClick={() => setSort(by !== key ? { by: key, back: false } : back ? { by: "type", back: false } : { by, back: true })} className={`inline-flex min-h-11 items-center gap-0.5 font-medium hover:text-text-primary ${by === key ? "text-text-primary" : ""}`}>{title}<span aria-hidden className={`material-symbols-outlined !text-base ${by === key ? "" : "opacity-30"}`}>{by !== key ? "unfold_more" : back ? "arrow_upward" : "arrow_downward"}</span></button> : title}
    </TableHead>
  );
  /** The target share opens the window with the targets, as in the main app. A coloured frame: the user has set something there. */
  const goal = (p: Position, text: React.ReactNode, size: string) => (
    <button type="button" onClick={() => setEdited(p.figi)} title="Изменить цели" className={`inline-flex items-center gap-1 whitespace-nowrap rounded border text-xs text-text-secondary hover:border-coral hover:text-text-primary ${size} ${p.own.length ? "border-coral" : "border-border"}`}>
      <span aria-hidden className="material-symbols-outlined !text-xs !leading-none">track_changes</span><span className="sr-only">Изменить цели, {p.name}: </span>{text}
    </button>
  );
  return (
    <section>
      {full ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 md:gap-4">
          <input type="search" value={asked} onChange={(e) => setAsked(e.target.value)} aria-label="Найти в портфеле" placeholder="Название или тикер" className="input md:!w-72" />
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm md:ml-auto"><Checkbox checked={hideZero} onCheckedChange={(on) => setHideZero(on === true)} />Скрыть с нулевой целью</label>
        </div>
      ) : <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-lg font-semibold !uppercase text-text-primary ![font-family:var(--font-v2-title)]">Бумаги в портфеле</h2>
        <div className="flex items-center space-x-4 text-sm">
          <label className="flex min-h-11 cursor-pointer items-center space-x-2"><Checkbox checked={hideZero} onCheckedChange={(on) => setHideZero(on === true)} /><span>Скрыть с нулевой целью</span></label>
          <Link href="/v2/portfolio" className="flex min-h-11 items-center gap-1 text-coral hover:underline">Управлять<span aria-hidden className="material-symbols-outlined text-base">chevron_right</span></Link>
        </div>
      </div>}
      <div className="num rounded-lg border border-border/50 bg-card max-[389px]:[&_table]:text-[13px] [&_td]:max-lg:px-2 [&_td]:py-3 [&_th]:max-lg:px-2 max-md:[&_:is(td,th):first-child]:pr-1 max-md:[&_:is(td,th):last-child]:pl-1 max-md:[&_:is(td,th):not(:first-child,:last-child)]:px-1 max-[359px]:[&_:is(td,th)]:!px-1">
        <Table>
          <TableHeader>
            <TableRow>
              {head("Бумага", "name", "")}
              <TableHead className={wide}>Цена и кол-во</TableHead>
              {head("Прибыль", "profit", wide)}
              {head("Путь к цели", "progress", "hidden whitespace-nowrap lg:table-cell")}
              {head(<>Сумма<span className="hidden md:inline"> и план</span></>, "value", "whitespace-nowrap text-right")}
              {head("Доля и цель", "gap", wide)}
              {full && head("Прибыль", "profit", "text-right md:hidden")}
              <TableHead className={`text-right ${full ? "max-md:hidden" : ""}`}>Что делаем</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => {
              const progress = p.target_progress * 100, state = fate(p.figi, p.target, data).title, trade = data.plan.trades.find((t) => t.figi === p.figi), { label, color } = TYPES[p.type];
              const todo = trade && <Link href="/v2/trades" onClick={() => pick({ pick: p.figi })} className={`font-bold hover:underline min-[360px]:whitespace-nowrap ${trade.side === "buy" ? "text-[var(--good)]" : "text-[var(--bad)]"}`}>{trade.side === "buy" ? "Докупаем" : trade.weight_after > 0.0005 ? "Продаём часть" : "Продаём"}</Link>;
              const aim = goal(p, p.target === null ? pct(p.weight, 1) : <><span className="max-[359px]:hidden">{pct(p.weight, 1)}, цель </span>{pct(p.target, 1)}</>, "h-9 px-1.5");
              return (
                <TableRow key={p.figi}>
                  <TableCell>
                    <Link href={`/v2/instrument/${p.figi}`} className="block font-bold text-text-primary hover:text-coral">{p.name}</Link>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"><Badge className={`${color} !px-1.5 !py-0 !text-[10px] text-white`}>{p.type ? label : p.kind === "corp" ? "Облигация" : CLASSES[p.kind]}</Badge>{p.ticker}</span>
                    {full && (todo || state !== "Держим") && <span className="mt-1 block text-sm md:hidden">{todo ?? state}</span>}
                  </TableCell>
                  <TableCell className={`${wide} text-text-primary`}>{price(p.price)}<span className={second}>{p.quantity.toLocaleString("ru-RU")} шт.</span></TableCell>
                  <TableCell className={wide}><Profit p={p} /></TableCell>
                  {/* A bond is not bought for half of its price more, so the default goal of the backend says nothing about it. An own goal or stop does */}
                  <TableCell className="hidden lg:table-cell">{isAimed(p) ? <div className="w-32"><Progress value={progress} color={progress >= 0 ? "success" : "coral"} showLabel size="sm" isExitProgress /></div> : "—"}</TableCell>
                  <TableCell className="whitespace-nowrap text-right font-bold text-text-primary">{rub(p.value)}<span className={`${second} ${full ? "max-md:hidden" : ""}`}>план {rub(p.planned)}</span>{full && <span className="mt-1 block font-normal md:hidden">{aim}</span>}</TableCell>
                  <TableCell className={`${wide} text-text-primary`}>
                    <span className="block font-medium">{pct(p.weight, 2)}</span>
                    {goal(p, p.target === null ? "без цели" : pct(p.target, 2), "mt-1 px-1.5 max-lg:h-8")}
                  </TableCell>
                  {full && <TableCell className="whitespace-nowrap text-right md:hidden"><Profit p={p} /></TableCell>}
                  <TableCell className={`text-right ${full ? "max-md:hidden" : ""}`}>
                    {todo ?? state}
                    <span className="mt-1 block md:hidden">{aim}</span>
                  </TableCell>
                </TableRow>
              );
            })}
            {full && !asked.trim() && data.cash >= 1 && <TableRow><TableCell className="font-bold text-text-primary">Деньги на счёте</TableCell><TableCell className={wide} /><TableCell className={wide} /><TableCell className="hidden lg:table-cell" /><TableCell className="whitespace-nowrap text-right font-bold text-text-primary">{rub(data.cash)}</TableCell><TableCell className={`${wide} text-text-primary`}>{pct(data.cash / data.total, 2)}</TableCell><TableCell /></TableRow>}
            {full && !rows.length && <TableRow><TableCell colSpan={7} className="h-24 text-center text-text-secondary">Не нашёл</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      {editedPaper && <EditTargetsDialog key={editedPaper.figi} paper={editedPaper} onClose={() => setEdited(null)} />}
    </section>
  );
}
