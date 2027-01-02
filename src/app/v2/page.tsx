"use client";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Icon, Loading } from "@/v2/components/bits";
import { lacking, Skipped } from "@/v2/components/Orders";
import { PortfolioTable } from "@/v2/components/PortfolioTable";
import { RiskBlock } from "@/v2/components/RiskBlock";
import { Sputnik } from "@/v2/components/Sputnik";
import type { Overview } from "@/v2/lib/api";
import { useApp } from "@/v2/lib/app";
import { useRemembered } from "@/v2/lib/store";
import { barred, debt, postponed, pct, reading, reason, rub, trades, unread, verb, when } from "@/v2/lib/words";

/** Mission Control: the assistant on top, the middle as in the current version. */
export default function MissionControl() {
  const { data } = useApp();
  if (!data) return <Loading />;
  return (
    <div className="space-y-4 md:space-y-6">
      <section className="relative py-1 text-center md:py-8 md:text-left">
        {/* The band of the current version is dark in both themes, which hides the title in the light one */}
        <div className="skewed-bg !bg-primary/5 dark:!bg-[rgba(26,34,56,0.5)]" />
        <h1 className="relative text-[26px] uppercase leading-tight text-primary md:text-[64px]">Центр управления</h1>
      </section>
      <Mission data={data} />
      <RiskBlock data={data} />
      {data.positions.length > 0 && <PortfolioTable data={data} />}
    </div>
  );
}

/** Without it a channel that is not read looks like a channel without news. */
function Unread({ data }: { data: Overview }) {
  const why = unread(data.channel_check);
  return why ? <p className="num mt-1 text-sm text-text-secondary">{why}</p> : null;
}

/** The point of the whole app on one card: what to do, why, what it changes, one button. */
function Mission({ data }: { data: Overview }) {
  const set = useRemembered((s) => s.set), { plan, total } = data, later = postponed(data.answered), owed = debt(data.accounts);
  if (!plan.trades.length) {
    const nothing = !data.channel && !plan.targets_total;
    return (
      <Card className="flex items-center gap-4">
        <Sputnik mood="rest" className="h-20 w-20" />
        <div>
          <h2 className="text-xl">{owed ? "Счёт в минусе" : nothing ? "Пока без рекомендаций" : later.length ? "На сегодня всё" : "Всё в порядке"}</h2>
          <p className="num text-text-secondary">{nothing ? `${reading(data.channel_check)}. Цель бумаге можно задать и сейчас` : later.length ? `Отложенное предложу ${when(later[0].until!)}` : "Сделок нет"}</p>
          {lacking(data) && <p className="num text-sm text-text-secondary">{lacking(data)}</p>}
          <Debt owed={owed} />
          <Skipped />
          <Barred data={data} />
          <Unnamed data={data} />
          <Unread data={data} />
        </div>
      </Card>
    );
  }
  return (
    <Card className="!border-coral !p-4 sm:!p-6">
      <div className="flex items-center gap-3">
        <Sputnik mood="news" className="h-16 w-16 md:h-24 md:w-24" />
        <div><h2 className="text-xl leading-snug md:text-2xl">Хэй, портфель пора обновить</h2><p className="text-text-secondary">{trades(plan.trades.length)}</p></div>
      </div>
      <Debt owed={owed} />
      <Trades data={data} />
      <Skipped className="mt-1" />
      <Barred data={data} />
      <Unnamed data={data} />
      <Unread data={data} />
      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mx-4 -mb-4 flex flex-col gap-2 rounded-b-xl bg-card px-4 py-3 md:static md:m-0 md:mt-4 md:flex-row md:items-center md:justify-between md:p-0">
        <p className="num text-[15px]"><span className="text-text-secondary">Потеря в кризис</span> {rub(-plan.crisis.now * total)} → <b>{rub(-plan.crisis.after * total)}</b></p>
        <Link href="/v2/trades" onClick={() => set({ pick: null })} className="btn-primary shrink-0 !text-base">Перейти к сделкам</Link>
      </div>
    </Card>
  );
}

const Debt = ({ owed }: { owed: string }) => (owed ? <p className="num mt-1 text-sm font-semibold text-[var(--bad)]">{owed}. Пополни счёт: за долг брокер берёт плату</p> : null);

const Names = ({ of }: { of: { figi: string | null; name: string }[] }) => of.map((p, i) => <span key={p.figi}>{i > 0 && ", "}<Link href={`/v2/instrument/${p.figi}`} className="font-bold text-coral hover:underline">{p.name}</Link></span>);

/** Without it a paper of the channel that cannot be bought looks forgotten. */
const Barred = ({ data }: { data: Overview }) => barred(data).map(([why, list]) => <p key={why} className="mt-3 text-sm text-text-secondary">Не покупаем, {why}: <Names of={list} /></p>);

/** Ideas that the channel gives no share for are never traded by themselves: the share is the user's decision. */
function Unnamed({ data: { channel, positions, plan } }: { data: Overview }) {
  const decided = new Set([...positions.filter((p) => p.target !== null), ...plan.trades, ...plan.skipped].map((p) => p.figi));
  const ideas = channel?.papers.filter((p) => p.status === "open" && p.weight === null && p.figi && !decided.has(p.figi)) ?? [];
  if (!ideas.length) return null;
  return (
    <p className="mt-3 text-sm text-text-secondary">
      В канале без доли, задай свою: <Names of={ideas} />
    </p>
  );
}

const SHOWN = 4;

function Trades({ data }: { data: Overview }) {
  const set = useRemembered((s) => s.set), all = data.plan.trades;
  const rows = (list: typeof all) => (
    <ul className="divide-y divide-border">
      {list.map((t) => (
        <li key={t.figi}>
          <Link href="/v2/trades" onClick={() => set({ pick: t.figi })} className="flex gap-3 py-2.5 hover:text-coral md:py-3">
            <Icon name={t.cause === "channel" ? "campaign" : "person"} className="mt-0.5 text-coral" />
            <span className="min-w-0 flex-1">
              <span className="num flex items-baseline justify-between gap-3 font-bold leading-snug"><span>{verb(t)}: {t.name}</span><span className="whitespace-nowrap">{rub(t.amount)}</span></span>
              <span className="num flex items-baseline justify-between gap-3 text-sm leading-snug text-text-secondary"><span className="line-clamp-2">{reason(t, data).text}</span><span className="whitespace-nowrap">{pct(t.weight_now, 1)} → {pct(t.weight_after, 1)}</span></span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
  const rest = all.slice(SHOWN);
  return (
    <div className="mt-3 border-y border-border">
      {rows(all.slice(0, SHOWN))}
      {rest.length > 0 && <details className="border-t border-border"><summary className="flex min-h-11 items-center font-bold text-coral">Ещё {trades(rest.length)}<Icon name="expand_more" className="turn !text-lg transition-transform" /></summary>{rows(rest)}</details>}
    </div>
  );
}
