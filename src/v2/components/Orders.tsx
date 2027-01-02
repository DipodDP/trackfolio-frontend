"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { type Overview, type PaperPost, type Prices, type Trade, trouble, v2 } from "@/v2/lib/api";
import { useQuery } from "@tanstack/react-query";
import { useApp, useChange } from "@/v2/lib/app";
import { useRemembered } from "@/v2/lib/store";
import { accountName, day, deals, firstAccount, isBond, onAccount, opening, pct, postponed, price, question, reason, rub, share, trades, when } from "@/v2/lib/words";
import { Alert, Change, Icon } from "./bits";
import { EditTargetsDialog } from "./EditTargetsDialog";
import { Posts } from "./Posts";
import { Sheet } from "./Sheet";
import { OnMoon, Say } from "./Sputnik";
import { TrendChart } from "./TrendChart";

export interface Answer { figi: string; made: { name: string; side: Trade["side"]; amount: number; filled: boolean } | null }
interface Placed { status: string; lots: number; amount: number }

/** Every trade is a question of its own. "Yes" trades it, "no" and "skip" are remembered at once, so leaving halfway loses nothing. */
export function Orders({ data, done, onAnswer, onClose }: { data: Overview; done: Answer[]; onAnswer: (answer: Answer) => void; onClose: () => void }) {
  const { pick, set } = useRemembered(), { plan } = data;
  const a = plan.trades.find((x) => x.figi === pick) ?? plan.trades[0];
  const passed = done.filter((d) => d.made || !plan.trades.some((x) => x.figi === d.figi)).length; // a skipped trade that came back is not passed any more
  if (!a) return <Ran data={data} done={done} onClose={onClose} />;
  const answered = (made: Answer["made"]) => { set({ pick: null }); onAnswer({ figi: a.figi, made }); window.scrollTo({ top: 0 }); };
  return <Order key={`${a.figi} ${a.side}`} data={data} a={a} passed={passed} count={passed + plan.trades.length} just={done.at(-1)?.made} onAnswer={answered} />;
}

function Order({ data, a, passed, count, just, onAnswer }: { data: Overview; a: Trade; passed: number; count: number; just?: Answer["made"]; onAnswer: (made: Answer["made"]) => void }) {
  const { client, accounts: counted } = useApp(), { plan, accounts, total } = data, reserve = plan.reserve ?? plan.fee;
  const last = useRemembered((s) => (client ? s.lastAccount[client.id] : undefined)), remember = useRemembered((s) => s.setLastAccount);
  const [sheet, setSheet] = useState<"why" | "later" | "share" | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const account = accounts.find((x) => x.id === chosen) ?? firstAccount(a, accounts, last, reserve), { lots, amount } = account ? onAccount(a, account, reserve) : { lots: 0, amount: 0 };

  const trade = useChange(() => v2<Placed>(client!.id, "POST", "/trades", { data: { figi: a.figi, side: a.side, lots, price: a.price, account_id: account!.id, account_ids: counted, idempotency_key: key } }));
  const answer = useChange((body: { answer: "later" | "declined"; until?: string; trades: { figi: string; message_id: number | null }[] }) => v2(client!.id, "PUT", "/trade-answers", { data: body }));
  const busy = trade.isPending || answer.isPending, off = data.trading === "off";
  const one = [{ figi: a.figi, message_id: a.message_id }], next = opening(1);
  const problem = trade.error ? trouble(trade.error, { 400: "Биржа закрыта или бумага сейчас не торгуется", 403: "Реальные заявки выключены", 409: "План изменился. Проверь сделку ещё раз", PRICE_MOVED: "Цена ушла больше чем на 1%, сделки не было. Попробуй позже" }) : answer.error ? trouble(answer.error) : undefined;

  const yes = () => trade.mutate(undefined, {
    onSuccess: (r) => { remember(client!.id, account!.id); onAnswer({ name: a.name, side: a.side, amount: r.lots ? r.amount : amount, filled: r.lots >= lots }); },
    // Without an answer the order may have been placed, and the same key keeps it single. A refused one is over
    onError: (e) => { const status = (e as { response?: { status?: number } }).response?.status; if (status && status < 500 && status !== 424) setKey(crypto.randomUUID()); },
  });
  const why = reason(a, data), posts = data.channel?.papers.find((p) => p.figi === a.figi)?.posts, held = data.positions.find((p) => p.figi === a.figi)?.quantity ?? 0;
  return (
    <Screen trouble={problem} buttons={<>
      <Yes busy={busy} disabled={off || !lots} onClick={yes}>{off ? "Реальные заявки выключены" : !lots ? (a.side === "buy" ? "Не хватает денег на счёте" : "На этом счёте бумаги нет") : `Да, ${a.side === "sell" ? "продавай" : a.weight_now > 0 ? "докупай" : "покупай"}`}</Yes>
      <div className="grid grid-cols-3 gap-1">
        <Quiet note="подробнее" onClick={() => setSheet("why")}>Почему?</Quiet>
        <Quiet note={`до ${day(next)}`} busy={busy} onClick={() => answer.mutate({ answer: "later", until: next, trades: one }, { onSuccess: () => onAnswer(null) })}>Пропустить</Quiet>
        <Quiet note="не предлагать" busy={busy} onClick={() => answer.mutate({ answer: "declined", trades: one }, { onSuccess: () => onAnswer(null) })}>Нет</Quiet>
      </div>
    </>}>
      {count > 1 && (
        <div>
          <div className="flex items-center justify-between gap-3 text-sm font-bold"><p>Сделка {passed + 1} из {count}</p><button type="button" onClick={() => setSheet("later")} className="-my-2 min-h-11 text-text-secondary hover:text-text-primary">Отложить все</button></div>
          <div role="progressbar" aria-label="Пройдено сделок" aria-valuemin={0} aria-valuemax={count} aria-valuenow={passed} className="mt-2 h-3 overflow-hidden rounded-full border border-border"><div className="h-full rounded-full bg-coral transition-[width] duration-300" style={{ width: `${((passed + 1) / count) * 100}%` }} /></div>
        </div>
      )}
      {just && <div role="status" className="num rounded-xl border border-border bg-card px-4 text-[15px]"><Made m={just} /></div>}
      <Skipped className="!-mb-1 !mt-1" />
      <Say mood={a.cause === "channel" ? "news" : "calm"} more={posts?.length ? "Что писал канал" : "Подробнее"} onClick={() => setSheet("why")}><span className="line-clamp-4">{why.text}</span><span className="num mt-0.5 block text-sm text-text-secondary">{why.note}</span></Say>
      <Ask>{question(a, amount || a.amount)}</Ask>
      <fieldset>
        <legend className="mb-1.5 text-sm text-text-secondary">{a.side === "buy" ? "На какой счёт" : "С какого счёта"}</legend>
        <div className="num divide-y divide-border rounded-xl border border-border bg-card">
          {accounts.filter((x) => a.side === "buy" || x.holdings[a.figi] || x.id === account?.id).map((x) => {
            const room = onAccount(a, x, reserve);
            return (
              <label key={x.id} className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 text-[15px] leading-snug">
                <input type="radio" name="account" checked={x.id === account?.id} disabled={busy} onChange={() => { setChosen(x.id); setKey(crypto.randomUUID()); trade.reset(); }} className="size-5 shrink-0 accent-[var(--color-coral)]" />
                <span className="min-w-0 flex-1"><b className="block">{accountName(x)}</b>
                  <span className="text-sm text-text-secondary">{a.side === "buy" ? `свободно ${rub(x.cash)}` : `${(x.holdings[a.figi] ?? 0).toLocaleString("ru-RU")} шт.`}{room.lots > 0 && room.lots < a.lots && `, хватит на ${rub(room.amount)} из ${rub(a.amount)}`}</span></span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <dl className="num divide-y divide-border rounded-xl border border-border bg-card px-4 text-[15px]">
        {[
          ["Количество", `${((lots || a.lots) * a.lot).toLocaleString("ru-RU")} шт. по ${price(a.price)}`],
          ["Доля в портфеле", `${pct(a.weight_now, 1)} → ${pct(a.weight_now + ((a.side === "buy" ? 1 : -1) * (amount || a.amount)) / total, 1)}`],
          ...(a.target_price ? [["Цель канала", `${price(a.target_price)} (${pct(a.target_price / a.price - 1, 0, true)})`]] : []),
          ["Комиссия, до", rub((amount || a.amount) * plan.fee)],
          ["Потеря в кризис", `${rub(-plan.crisis.now * total)} → ${rub(-(plan.crisis.now + (a.crisis - plan.crisis.now) * ((amount || a.amount) / a.amount)) * total)}`],
        ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2.5"><dt className="text-text-secondary">{k}</dt><dd className="text-right font-bold">{v}</dd></div>)}
      </dl>
      <button type="button" onClick={() => setSheet("share")} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-coral hover:underline"><Icon name="tune" className="!text-lg" />Другая доля</button>
      {sheet === "why" && <Why a={a} about={`${why.text}\n${why.note}`} after={held + (a.side === "buy" ? 1 : -1) * a.quantity} posts={posts} onClose={() => setSheet(null)} />}
      {sheet === "share" && <EditTargetsDialog paper={a} onClose={() => setSheet(null)} />}
      {sheet === "later" && <Later count={plan.trades.length} busy={busy} onClose={() => setSheet(null)} onAt={(until) => answer.mutate({ answer: "later", until, trades: plan.trades.map((t) => ({ figi: t.figi, message_id: t.message_id })) }, { onSuccess: () => setSheet(null) })} />}
    </Screen>
  );
}

/** The way back to what was skipped: a single trade opens at once, several are chosen from a list. `only`: on the page of one paper. */
export function Skipped({ className = "", only }: { className?: string; only?: string }) {
  const { data, client } = useApp(), set = useRemembered((s) => s.set), router = useRouter();
  const [open, setOpen] = useState(false);
  const back = useChange((figi: string[]) => v2(client!.id, "DELETE", "/trade-answers", { params: { figi } }));
  const later = postponed(data?.answered ?? []).filter((l) => !only || l.figi === only);
  if (!later.length) return null;
  const restore = (figis: string[]) => back.mutate(figis, { onSuccess: () => { set({ pick: figis.length === 1 ? figis[0] : null }); setOpen(false); router.push("/v2/trades"); window.scrollTo({ top: 0 }); } });
  const failed = <Alert>{back.error && trouble(back.error)}</Alert>;
  return (
    <div className={className}>
      <button type="button" disabled={back.isPending} onClick={() => (later.length > 1 ? setOpen(true) : restore([later[0].figi]))} className="inline-flex min-h-11 items-center gap-1.5 text-left text-sm font-bold text-coral hover:underline">
        <Icon name="undo" className="!text-lg" />{later.length > 1 ? `Вернуться к пропущенным: ${later.length}` : only ? `Отложено до ${when(later[0].until!)}. Вернуться` : `Вернуться к сделке: ${later[0].name}`}
      </button>
      {!open && failed}
      {open && (
        <Sheet title="Пропущенные сделки" about="К какой вернуться?" onClose={() => setOpen(false)}>
          {failed}
          <ul className="max-h-[50vh] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-background">
            {later.map((l) => (
              <li key={l.figi}>
                <button type="button" disabled={back.isPending} onClick={() => restore([l.figi])} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-card">
                  <span className="min-w-0 flex-1"><b className="block leading-snug">{l.name}</b><span className="text-sm text-text-secondary">предложу {day(l.until!)}</span></span>
                  <Icon name="chevron_right" className="text-text-secondary" />
                </button>
              </li>
            ))}
          </ul>
          <Quiet busy={back.isPending} onClick={() => restore(later.map((l) => l.figi))}>Вернуть все {later.length}</Quiet>
        </Sheet>
      )}
    </div>
  );
}

/** What the money does not cover: never bought by itself, only proposed again. */
export const lacking = ({ plan, total }: Overview) => (plan.short > 0.01 * total ? `Не хватает ${rub(plan.short)}. Предложу снова, когда будут деньги.` : "");

const Made = ({ m }: { m: NonNullable<Answer["made"]> }) => (
  <p className="flex items-center gap-3 py-3">
    <Icon name={m.filled ? "check" : "schedule"} className={m.filled ? "text-[var(--good)]" : "text-[var(--warn)]"} />
    <span className="min-w-0 flex-1 font-semibold">{m.filled ? (m.side === "buy" ? "Куплено" : "Продано") : "Заявка отправлена"}: {m.name}</span><b className="whitespace-nowrap">{rub(m.amount)}</b>
  </p>
);

/** The trades of this visit, once there is nothing left to ask. */
function Ran({ data, done, onClose }: { data: Overview; done: Answer[]; onClose: () => void }) {
  const made = done.flatMap((d) => d.made ?? []), later = postponed(data.answered);
  return (
    <Screen buttons={<Yes onClick={onClose}>Отлично</Yes>}>
      <OnMoon mood="done" />
      <div role="status">
        <h1 className="ask">Готово</h1>
        <p className="num mt-1 text-text-secondary">Потеря в кризис теперь {rub(-data.plan.crisis.now * data.total)}. {lacking(data)}{later[0] ? ` Отложено до ${when(later[0].until!)}: ${trades(later.length)}.` : ""}</p>
      </div>
      <ul className="num divide-y divide-border rounded-xl border border-border bg-card px-4">
        {made.map((m, i) => <li key={i}><Made m={m} /></li>)}
      </ul>
    </Screen>
  );
}

/** The question takes the focus when it changes, so a screen reader says it and the old button is left behind. */
function Ask({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return <h1 ref={ref} tabIndex={-1} className="ask">{children}</h1>;
}

/** On a phone the buttons stay under the thumb, on a computer they follow the text. */
const Screen = ({ children, buttons, trouble: problem }: { children: React.ReactNode; buttons: React.ReactNode; trouble?: string }) => (
  <div className="relative mx-auto max-w-xl bg-background pb-36 md:rounded-2xl md:border md:border-border md:bg-card md:p-8">
    <div className="space-y-4">{children}</div>
    <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 space-y-1 border-t border-border bg-background px-4 pb-2 pt-3 md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
      <Alert>{problem}</Alert>
      {buttons}
    </div>
  </div>
);
const Yes = ({ busy, ...props }: { busy?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) => <Button isLoading={busy} className="min-h-14 w-full !text-lg !font-extrabold" {...props} />;
const Quiet = ({ note, busy, children, onClick }: { note?: string; busy?: boolean; onClick: () => void; children: React.ReactNode }) => <button type="button" disabled={busy} onClick={onClick} className="min-h-12 w-full rounded-lg font-bold leading-tight hover:bg-border/40 disabled:opacity-60">{children}{note && <span className="block text-xs font-normal text-text-secondary">{note}</span>}</button>;

/** A year of prices for one paper. */
export function usePrices(figi: string) {
  const { client } = useApp();
  return useQuery({ queryKey: ["prices", client?.id, figi], enabled: !!client, staleTime: 3_600_000, retry: false, queryFn: () => v2<Prices>(client!.id, "GET", `/instruments/${figi}/prices`) });
}

function Why({ a, about, after, posts, onClose }: { a: Trade; about: string; after: number; posts?: PaperPost[]; onClose: () => void }) {
  const { data: year } = usePrices(a.figi); // the answer does not depend on the chart
  return (
    <Sheet title={a.name} about={about} onClose={onClose}>
      <div className="-my-3"><Change title="После сделки" to={`${share(a.weight_after)} · ${after.toLocaleString("ru-RU")} шт.`} /></div>
      <Posts posts={posts} />
      {!!year?.dates.length && (
        <div>
          <p className="mb-1 text-sm font-bold text-text-secondary">{a.name} за год, сейчас {price(a.price)}{a.target_price && `, цель канала ${price(a.target_price)}`}</p>
          <TrendChart name={a.name} dates={year.dates} values={year.prices} format={price} level={a.target_price ? { value: a.target_price, label: "цель" } : undefined} />
          {isBond(a.kind) && <p className="mt-1 text-sm text-text-secondary">График без накопленного купона</p>}
        </div>
      )}
      {a.cause === "channel" && <p className="text-sm text-text-secondary">Не гарантирует прибыль в будущем</p>}
      <Yes onClick={onClose}>Понятно</Yes>
    </Sheet>
  );
}

function Later({ count, onClose, onAt, busy }: { count: number; onClose: () => void; onAt: (at: string) => void; busy: boolean }) {
  const next = opening(1), week = opening(7), tomorrow = new Date(next).toDateString() === new Date(Date.now() + 864e5).toDateString();
  return (
    <Sheet title={`Отложить ${count > 1 ? `все ${deals(count)}` : "сделку"}?`} about="Без ответа сделок не будет" onClose={onClose}>
      {([[tomorrow ? "Завтра в 10:00" : when(next), "Открытие биржи", next], ["Через неделю", when(week), week]] as const).map(([title, note, at]) => (
        <button key={title} type="button" disabled={busy} onClick={() => onAt(at)} className="min-h-16 w-full rounded-xl border border-border bg-background px-4 py-2.5 text-left hover:border-coral"><b className="block text-[17px]">{title}</b><span className="text-sm text-text-secondary">{note}</span></button>
      ))}
    </Sheet>
  );
}
