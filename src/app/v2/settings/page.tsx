"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/Skeleton";
import apiClient from "@/lib/api-client";
import type { ApiClient, BrokerAccountsResponse } from "@/types/api";
import { Alert, Heading, Icon, Panel } from "@/v2/components/bits";
import { Sheet } from "@/v2/components/Sheet";
import { clientName } from "@/v2/components/Shell";
import { trouble, v1 } from "@/v2/lib/api";
import { useApp, useChange, useClients } from "@/v2/lib/app";
import { useRemembered } from "@/v2/lib/store";
import { accountName, day, papers, reading, rub, unread, when } from "@/v2/lib/words";

/** What the app works with: the broker, the accounts, the channel. Everything else is set where it is shown. */
export default function SettingsPage() {
  const { clients, client, error } = useClients();
  return (
    <div className="space-y-4">
      <Heading>Настройки</Heading>
      <Alert>{error && trouble(error)}</Alert>
      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        <Broker clients={clients} current={client} />
        {client && <Accounts key={client.id} client={client} />}
        <Channel />
        <Panel title="Портфель">
          <ul className="-my-1 divide-y divide-border">
            <Row href="/settings/risk-profile" icon="pie_chart" title="Профиль риска" note="Доли высокого и низкого риска" />
            <Row href="/v2/portfolio" icon="track_changes" title="Цели по бумагам" note="Доля, цель, стоп" />
            <Row href="/dashboard" icon="history" title="Текущая версия" note="Работает как раньше" />
          </ul>
        </Panel>
      </div>
    </div>
  );
}

function Row({ href, icon, title, note }: { href: string; icon: string; title: string; note: string }) {
  return <li><Link href={href} className="group flex min-h-14 items-center gap-3 py-2.5"><Icon name={icon} className="text-coral" /><span className="min-w-0 flex-1"><b className="block group-hover:text-coral">{title}</b><span className="text-sm text-text-secondary">{note}</span></span><Icon name="chevron_right" className="text-text-secondary" /></Link></li>;
}

const number = (form: HTMLFormElement, name: string) => String(new FormData(form).get(name) ?? "").trim();

function Broker({ clients, current }: { clients?: ApiClient[]; current?: ApiClient }) {
  const set = useRemembered((s) => s.set), [adding, setAdding] = useState(false), [paying, setPaying] = useState(false), [leaving, setLeaving] = useState<ApiClient | null>(null);
  const queries = useQueryClient();
  const add = useChange(async (body: { token: string; is_sandbox: boolean }) => (await apiClient.post<ApiClient>("/api-clients", { broker_type: "t_investments", ...body })).data);
  const pay = useChange((amount: string) => apiClient.post(`/api-clients/${current!.id}/sandbox/deposit`, { amount, currency: "rub" }));
  const remove = useChange(async (id: number) => {
    await apiClient.delete(`/api-clients/${id}`);
    // At once, or the screens would show the error of the deleted connection until the list is read again
    queries.setQueryData<ApiClient[]>(["v2", "clients"], (all) => all?.filter((c) => c.id !== id));
    if (id === current?.id) set({ clientId: null, pick: null });
  });
  if (!clients) return <Panel title="Брокер"><Skeleton className="h-24 w-full" /></Panel>;
  return (
    <Panel title="Брокер">
      {clients.length ? (
        <div role="radiogroup" aria-label="Подключение" className="-my-1 divide-y divide-border">
          {clients.map((c) => (
            <div key={c.id} className="flex items-center">
              <label className="flex min-h-14 flex-1 cursor-pointer items-center gap-3 py-2.5">
                <input type="radio" name="client" checked={c.id === current?.id} onChange={() => set({ clientId: c.id, pick: null })} className="size-5 shrink-0 accent-[var(--color-coral)]" />
                <span className="flex-1"><b className="block">{clientName(c, clients)}</b><span className="text-sm text-text-secondary">Т-Инвестиции, подключено {day(c.created_at, true)}{c.is_sandbox ? "" : ". Заявки из новой версии выключены"}</span></span>
              </label>
              <button type="button" aria-label={`Удалить: ${clientName(c, clients)}`} onClick={() => { remove.reset(); setLeaving(c); }} className="-mr-2.5 flex size-11 shrink-0 items-center justify-center text-text-secondary hover:text-coral"><Icon name="delete" /></button>
            </div>
          ))}
        </div>
      ) : <p className="text-text-secondary">Подключи Т-Инвестиции. Начни с песочницы: сделки там не настоящие.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => { add.reset(); setAdding(true); }} className="btn-outline !px-4">Подключить</button>
        {current?.is_sandbox && <button type="button" onClick={() => { pay.reset(); setPaying(true); }} className="btn-outline !px-4">Пополнить песочницу</button>}
      </div>
      {adding && (
        <Sheet title="Подключить" about="Токен выпускается в настройках Т-Инвестиций. Для песочницы нужен отдельный токен." onClose={() => setAdding(false)}>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); add.mutate({ token: number(e.currentTarget, "token"), is_sandbox: new FormData(e.currentTarget).get("kind") === "sandbox" }, { onSuccess: (c) => { set({ clientId: c.id, pick: null }); setAdding(false); } }); }}>
            <div><label htmlFor="token" className="mb-1 block text-sm font-medium">Токен</label><input id="token" name="token" type="password" required minLength={10} autoComplete="off" placeholder="t.…" className="input" /></div>
            <fieldset className="flex gap-6"><legend className="mb-1 text-sm font-medium">Счёт</legend>
              {([["sandbox", "Песочница"], ["real", "Реальный"]] as const).map(([value, title]) => <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="radio" name="kind" value={value} defaultChecked={value === "sandbox"} className="size-5 accent-[var(--color-coral)]" />{title}</label>)}
            </fieldset>
            <Alert>{add.error && trouble(add.error, { 409: "Этот токен уже подключён", 422: "Это не токен Т-Инвестиций: он начинается с t." })}</Alert>
            <Button type="submit" isLoading={add.isPending} className="w-full">Подключить</Button>
          </form>
        </Sheet>
      )}
      {leaving && (
        <Sheet title="Удалить подключение?" about={`${clientName(leaving, clients)}, подключено ${day(leaving.created_at, true)}.\nБумаги и деньги у брокера останутся. Твои цели и ответы по сделкам в этом подключении пропадут.`} onClose={() => setLeaving(null)}>
          <Alert>{remove.error && trouble(remove.error)}</Alert>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setLeaving(null)} className="btn-outline">Отмена</button>
            <Button isLoading={remove.isPending} onClick={() => remove.mutate(leaving.id, { onSuccess: () => setLeaving(null) })}>Удалить</Button>
          </div>
        </Sheet>
      )}
      {paying && (
        <Sheet title="Пополнить песочницу" about="Деньги не настоящие, придут на первый счёт" onClose={() => setPaying(false)}>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); pay.mutate(number(e.currentTarget, "amount"), { onSuccess: () => setPaying(false) }); }}>
            <div><label htmlFor="amount" className="mb-1 block text-sm font-medium">Сумма, ₽</label><input id="amount" name="amount" type="number" inputMode="numeric" min={1} max={10_000_000} step={1} required defaultValue={1_000_000} className="input num" /></div>
            <Alert>{pay.error && trouble(pay.error, { 400: "В песочнице нет открытого счёта" })}</Alert>
            <Button type="submit" isLoading={pay.isPending} className="w-full">Пополнить</Button>
          </form>
        </Sheet>
      )}
    </Panel>
  );
}

function Accounts({ client }: { client: ApiClient }) {
  const chosen = useRemembered((s) => s.accounts[client.id]) ?? [], setAccounts = useRemembered((s) => s.setAccounts), { data, error: refused } = useApp();
  const { data: all, error: noAccounts } = useQuery({ queryKey: ["v2", "accounts", client.id], queryFn: async () => (await v1<BrokerAccountsResponse>(`/api-clients/${client.id}/accounts`)).accounts.filter((a) => a.is_active) });
  const error = all ? null : (refused ?? noAccounts); // v2 says what the broker has answered, the answer of v1 does not reach the browser
  const on = (id: string) => !chosen.length || chosen.includes(id);
  const toggle = (id: string) => {
    const next = all!.map((a) => a.id).filter((x) => (x === id ? !on(x) : on(x)));
    if (next.length) setAccounts(client.id, next.length === all!.length ? [] : next); // at least one account has to stay
  };
  return (
    <Panel title="Счета в портфеле">
      <Alert>{error && trouble(error)}</Alert>
      {!all && !error && <Skeleton className="h-14 w-full" />}
      <ul className="num -my-1 divide-y divide-border">
        {all?.map((a) => {
          const cash = data?.accounts.find((x) => x.id === a.id)?.cash;
          return <li key={a.id}><label className="flex min-h-14 cursor-pointer items-center gap-3 py-2.5"><Checkbox checked={on(a.id)} disabled={on(a.id) && (chosen.length || all.length) === 1} onCheckedChange={() => toggle(a.id)} className="h-6 w-6 border-text-secondary" /><span className="flex-1"><b className="block">{accountName(a)}</b>{cash !== undefined && <span className="text-sm text-text-secondary">свободно {rub(cash)}</span>}</span></label></li>;
        })}
        {all?.length === 0 && <li className="py-2 text-text-secondary">Открытых счетов нет</li>}
      </ul>
    </Panel>
  );
}

/** The server reads the channel itself, here one can see that it does. */
function Channel() {
  const { data, error, client } = useApp();
  const channel = data?.channel, check = data?.channel_check, open = channel?.papers.filter((p) => p.status === "open").length ?? 0;
  return (
    <Panel title="Канал">
      {!data && client ? (error ? <p className="text-text-secondary">Не загрузилось</p> : <Skeleton className="h-6 w-full" />) : <p className="num" role="status">{channel ? `${papers(open)} в портфеле канала. ${check && !unread(check) ? `Проверено ${when(check.checked_at)}` : `Обновлено ${when(channel.updated_at)}`}` : reading(check)}</p>}
      {unread(check) && <p className="num mt-1 text-text-secondary">{unread(check)}</p>}
    </Panel>
  );
}
