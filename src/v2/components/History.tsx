"use client";
import { useQuery } from "@tanstack/react-query";
import { type HistoryItem, trouble, v2 } from "@/v2/lib/api";
import { useApp, useChange } from "@/v2/lib/app";
import { day, rub, time } from "@/v2/lib/words";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert } from "./bits";

/** The kinds of operations of the broker, in the words of the app. What is not here is shown as another operation. */
export const TITLES: Record<string, string> = {
  buy: "Куплено", buy_card: "Куплено", buy_margin: "Куплено", delivery_buy: "Куплено", sell: "Продано", sell_card: "Продано", sell_margin: "Продано", delivery_sell: "Продано",
  input: "Пополнение", output: "Вывод денег", input_securities: "Бумаги зачислены", output_securities: "Бумаги списаны",
  coupon: "Купон", dividend: "Дивиденды", div_ext: "Дивиденды", dividend_transfer: "Дивиденды", overnight: "Доход за займ бумаг",
  bond_repayment: "Погашение части облигации", bond_repayment_full: "Погашение облигации",
  broker_fee: "Комиссия", service_fee: "Обслуживание", margin_fee: "Плата за маржу", success_fee: "Комиссия", track_mfee: "Комиссия", track_pfee: "Комиссия",
  tax: "Налог", bond_tax: "Налог с купона", dividend_tax: "Налог с дивидендов", benefit_tax: "Налог", tax_progressive: "Налог", bond_tax_progressive: "Налог с купона", dividend_tax_progressive: "Налог с дивидендов", tax_correction: "Возврат налога", accruing_varmargin: "Вариационная маржа",
};
const CURRENCY: Record<string, string> = { usd: "$", eur: "€", cny: "¥" };

type Row = { key: string; at: string; title: string; note?: string; value?: string; fee?: string; figi?: string };

const money = (value: number, currency: string) => /^(rub|)$/i.test(currency) ? rub(value, true) : `${value.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ${CURRENCY[currency.toLowerCase()] ?? currency.toUpperCase()}`;

/** Everything that happened to the account, day by day. A refusal can be taken back here. */
export function History() {
  const { data, client, accounts } = useApp();
  const { data: items, error } = useQuery({ queryKey: ["v2", "history", client?.id, accounts], enabled: !!client, queryFn: () => v2<HistoryItem[]>(client!.id, "GET", "/history", { params: { account_id: accounts } }) });
  const back = useChange((figi: string) => v2(client!.id, "DELETE", "/trade-answers", { params: { figi: [figi] } }));
  if (error) return <div className="rounded-xl border border-border bg-card p-5"><Alert>{trouble(error)}</Alert></div>;
  if (!items) return <Skeleton className="h-64 w-full" />;
  const rows: Row[] = [
    ...items.map((o) => ({
      key: o.id, at: o.at, title: `${TITLES[o.type] ?? "Другая операция"}${o.name ? `: ${o.name}` : ""}`,
      note: o.quantity ? `${o.quantity.toLocaleString("ru-RU")} шт.` : undefined,
      value: money(o.payment, o.currency), fee: o.fee ? money(o.fee, o.currency) : undefined,
    })),
    ...(data?.answered ?? []).filter((a) => a.answer === "declined").map((a) => ({ key: `no ${a.figi}`, at: a.answered_at, title: a.name, figi: a.figi })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  if (!rows.length) return <p className="rounded-xl border border-border bg-card p-6 text-center text-text-secondary">Пока пусто</p>;
  const days = [...new Set(rows.map((r) => day(r.at, true)))];
  return (
    <div className="num space-y-5">
      <Alert>{back.error && trouble(back.error)}</Alert>
      {days.map((d) => (
        <section key={d}>
          <h2 className="mb-2 text-sm text-text-secondary">{d}</h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4">
            {rows.filter((r) => day(r.at, true) === d).map((r) => (
              <li key={r.key} className="py-2">
                <div className="flex min-h-10 items-center justify-between gap-3">
                  <span className="min-w-0"><b className="block text-[15px] leading-snug">{r.title}</b><span className="text-sm text-text-secondary">{time(r.at)}{r.note && ` · ${r.note}`}</span></span>
                  {r.figi ? <button type="button" disabled={back.isPending} onClick={() => back.mutate(r.figi!)} className="min-h-11 whitespace-nowrap text-sm font-bold text-coral hover:underline">Отказ. Вернуть</button> : <b className="whitespace-nowrap">{r.value}</b>}
                </div>
                {r.fee && <p className="flex justify-between gap-3 text-sm text-text-secondary"><span>Комиссия</span><span className="whitespace-nowrap">{r.fee}</span></p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
