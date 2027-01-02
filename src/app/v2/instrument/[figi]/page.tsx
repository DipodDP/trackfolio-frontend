"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Progress } from "@/components/ui/Progress";
import { Skeleton } from "@/components/ui/Skeleton";
import { Change, Icon, Loading, Panel, Title } from "@/v2/components/bits";
import { EditTargetsDialog } from "@/v2/components/EditTargetsDialog";
import { Skipped, usePrices } from "@/v2/components/Orders";
import { Posts } from "@/v2/components/Posts";
import { ProfitBreakdown } from "@/v2/components/ProfitBreakdown";
import { TrendChart } from "@/v2/components/TrendChart";
import { trouble } from "@/v2/lib/api";
import { useApp } from "@/v2/lib/app";
import { useRemembered } from "@/v2/lib/store";
import { CLASSES, fate, isAimed, isBond, pct, price, rub, share, verb } from "@/v2/lib/words";

/** One paper: what to do with it, the price, what the user has, what the channel says. */
export default function Instrument() {
  const { figi } = useParams<{ figi: string }>();
  const { data } = useApp(), set = useRemembered((s) => s.set), { data: year, error } = usePrices(figi);
  const [editing, setEditing] = useState(false);
  if (!data) return <Loading />;
  const mine = data.positions.find((p) => p.figi === figi), trade = data.plan.trades.find((t) => t.figi === figi), said = data.channel?.papers.find((p) => p.figi === figi);
  const known = mine ?? trade ?? said;
  if (!known) return <><Title back="/v2/portfolio">Бумага</Title><p role="alert" className="rounded-xl border border-border bg-card p-5">Такой бумаги нет ни в портфеле, ни в канале</p></>;
  const kind = mine?.kind ?? trade?.kind, paper = { figi, ticker: known.ticker ?? "", name: known.name };
  const now = mine?.price ?? trade?.price ?? (kind && !isBond(kind) ? year?.prices.at(-1) : undefined);
  // The channel may name the price of a bond in percent, so it is compared with the price of the others only
  const target = (kind && isBond(kind) ? undefined : (mine?.target_price ?? trade?.target_price ?? said?.target_price)) ?? undefined;
  const goal = mine && mine.cost * (1 + mine.goal), stop = mine && mine.cost * (1 - mine.stop), ownGoal = mine?.own.includes("goal");
  const level = ownGoal ? { value: goal!, label: "твоя цель" } : target ? { value: target, label: "цель" } : undefined;
  const what = fate(figi, mine?.target ?? said?.weight ?? null, data);
  return (
    <div className="mx-auto max-w-5xl">
      <Title back="/v2/portfolio" note={[kind && CLASSES[kind], paper.ticker].filter(Boolean).join(" · ")}>{paper.name}</Title>
      <div className="flex flex-col gap-4 [&>*]:min-w-0 lg:grid lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <div className="max-lg:contents lg:space-y-4">
          <Panel className="order-2">
            {now && <p className="num text-2xl font-extrabold">{price(now)}{target && <span className="ml-2 inline-block text-sm font-normal text-text-secondary">цель канала {price(target)} ({pct(target / now - 1, 0, true)})</span>}</p>}
            {year?.dates.length ? <TrendChart name={paper.name} dates={year.dates} values={year.prices} format={price} level={level} /> : error || year ? <p className="text-sm text-text-secondary">{error ? trouble(error, { 404: "Нет графика" }) : "Нет графика"}</p> : <Skeleton className="h-44 w-full" />}
            {kind && isBond(kind) && !!year?.dates.length && <p className="mt-2 text-xs text-text-secondary">График без накопленного купона</p>}
          </Panel>
          {said && (
            <Panel title="Канал" className="order-5">
              {said.comment && <p>{said.comment}</p>}
              <div className="mt-1"><Change title={said.status === "closed" ? "Идея" : "Доля в канале"} to={said.status === "closed" ? "закрыта" : said.weight === null ? "не названа" : share(said.weight)} /></div>
              <Posts posts={said.posts} />
            </Panel>
          )}
        </div>
        <div className="max-lg:contents lg:space-y-4">
          {trade && (
            <Link href="/v2/trades" onClick={() => set({ pick: figi })} className="order-1 flex items-center gap-3 rounded-xl border-2 border-primary bg-card p-4">
              <span className="num flex-1"><b className="block">{verb(trade)} на {rub(trade.amount)}</b><span className="text-sm text-text-secondary">Доля {share(trade.weight_now)} → {share(trade.weight_after)}</span></span><Icon name="chevron_right" />
            </Link>
          )}
          <Skipped only={figi} className="order-1" />
          <Panel title="У тебя" className="order-3">
            <div className="-mt-2 divide-y divide-border">
              {mine ? <>
                <Change title={`${mine.quantity.toLocaleString("ru-RU")} шт. по ${price(mine.cost)}`} to={rub(mine.value)} />
                <Change title="Доля в портфеле" to={share(mine.weight)} />
                <Change title="Целевая доля" to={mine.target === null ? "не задана" : share(mine.target)} />
              </> : <p className="py-2 text-text-secondary">В портфеле нет</p>}
              {!trade && (mine ? mine.target !== null : what.note) && <Change title="Что делаем" to={what.title} />}
              {!trade && what.note && <p className="num py-2 text-right text-sm text-text-secondary">{what.note}</p>}
              {mine && isAimed(mine) && <Change title={ownGoal ? "Твоя цель" : mine.target_price ? "Цель канала" : "Цель по умолчанию"} to={price(goal!)} />}
              {mine && isAimed(mine) && <Change title={mine.own.includes("stop") ? "Твой стоп" : "Стоп по умолчанию"} to={price(stop!)} />}
            </div>
            {mine && isAimed(mine) && <div className="num flex items-center justify-between gap-4 border-t border-border py-2 text-sm"><span className="text-text-secondary">{mine.target_progress <= -1 ? "Ниже стопа" : mine.target_progress < 0 ? "Путь к стопу" : "Путь к цели"}</span><Progress value={mine.target_progress * 100} color={mine.target_progress >= 0 ? "success" : "coral"} showLabel size="sm" isExitProgress className="w-32" /></div>}
            <button type="button" onClick={() => setEditing(true)} className="btn-outline mt-3 w-full">{mine ? "Изменить цели" : "Задать долю"}</button>
            {editing && <EditTargetsDialog paper={paper} onClose={() => setEditing(false)} />}
          </Panel>
          {mine && <Panel title="Прибыль" className="order-4"><ProfitBreakdown p={mine} /></Panel>}
        </div>
      </div>
    </div>
  );
}
