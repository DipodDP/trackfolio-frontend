"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { type OwnTarget, trouble, v2 } from "@/v2/lib/api";
import { useApp, useChange } from "@/v2/lib/app";
import { BASE_SHARE, pct, price, rub, share as short } from "@/v2/lib/words";
import { Alert } from "./bits";
import { ProfitBreakdown } from "./ProfitBreakdown";

const text = (share: number) => String(+(share * 100).toFixed(2));
export interface Edited { figi: string; ticker: string; name: string }

/** The user's own share, goal and stop. The last two are counted from the average price, so a paper that is not held has only the share. */
export function EditTargetsDialog({ paper: { figi, ticker, name }, onClose }: { paper: Edited; onClose: () => void }) {
  const { data, client } = useApp();
  const p = data?.positions.find((x) => x.figi === figi), said = data?.channel?.papers.find((x) => x.figi === figi), planned = data?.plan.trades.find((x) => x.figi === figi);
  const target = p?.target ?? planned?.weight_after ?? null;
  const [was] = useState<Record<OwnTarget, string>>(() => ({ weight: target !== null ? text(target) : "", goal: p ? text(p.goal) : "", stop: p ? text(p.stop) : "" }));
  // A paper of the channel without a share starts from the usual first purchase; saving is still up to the user
  const [now, setNow] = useState(() => ({ ...was, weight: was.weight || (p ? "" : text(said?.weight ?? BASE_SHARE)) }));
  const save = useChange((body: Partial<Record<OwnTarget, number | null>>) => v2(client!.id, "PATCH", `/position-targets/${figi}`, { data: body }));
  if (!data) return null;
  const share = { weight: +now.weight / 100, goal: +now.goal / 100, stop: +now.stop / 100 };
  const send = (body: Partial<Record<OwnTarget, number | null>>) => (Object.keys(body).length ? save.mutate(body, { onSuccess: onClose }) : onClose());

  const fields: { key: OwnTarget; title: string; max: number; hint: string }[] = [{
    key: "weight", title: "Целевая доля, %", max: 100,
    hint: `${now.weight === "" ? "Без цели не трогаю" : p && share.weight && Math.abs(share.weight - p.weight) <= 0.01 ? "Почти как сейчас, сделки не будет" : rub(share.weight * data.total)}${said?.weight ? `, в канале ${short(said.weight)}` : ""}`,
  }];
  if (p) fields.push(
    { key: "goal", title: "Цель: рост к цене покупки, %", max: 900, hint: `Цена ${price(p.cost * (1 + share.goal))}${!p.own.includes("goal") && now.goal === was.goal ? (p.target_price ? ", цель канала" : ", цель по умолчанию") : ""}` },
    { key: "stop", title: "Стоп: падение от цены покупки, %", max: 100, hint: `Цена ${price(p.cost * (1 - share.stop))}` },
  );
  const own = p?.own ?? (planned?.cause === "own" ? (["weight"] as const) : []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Цели по бумаге</DialogTitle>
          <DialogDescription>{name} ({ticker}). {p ? `Сейчас ${pct(p.weight, 2)} портфеля, ${rub(p.value)}.` : "В портфеле нет."}</DialogDescription>
        </DialogHeader>
        {p && <div className="rounded-lg border border-border p-3 md:hidden"><p className="mb-2 text-sm font-bold">Прибыль</p><ProfitBreakdown p={p} /></div>}
        <form id="targets" className="space-y-4" onSubmit={(e) => { e.preventDefault(); send(Object.fromEntries(fields.filter(({ key }) => now[key] !== was[key] && now[key] !== "").map(({ key }) => [key, share[key]]))); }}>
          {fields.map(({ key, title, max, hint }) => (
            <div key={key}>
              <label htmlFor={`target-${key}`} className="mb-1 block text-sm font-medium">{title}</label>
              <input id={`target-${key}`} type="number" inputMode="decimal" step="any" required={was[key] !== ""} min={Math.min(0, +was[key])} max={max} value={now[key]} disabled={save.isPending} aria-describedby={`target-${key}-hint`} onChange={(e) => setNow({ ...now, [key]: e.target.value })} className="input" />
              <p id={`target-${key}-hint`} className="num mt-1 text-sm text-text-secondary">{hint}</p>
            </div>
          ))}
          <p className="text-sm text-text-secondary">Сделку подтвердишь отдельно</p>
          {own.length > 0 && <button type="button" disabled={save.isPending} onClick={() => send(Object.fromEntries(own.map((k) => [k, null])))} className="min-h-11 text-sm font-bold text-coral">Сбросить свои цели</button>}
          <Alert>{save.error && trouble(save.error, { 422: "Свои доли вместе больше 100%" })}</Alert>
        </form>
        <DialogFooter>
          <button type="button" onClick={onClose} disabled={save.isPending} className="min-h-11 px-4 text-sm font-medium text-text-secondary hover:text-text-primary">Отмена</button>
          <button type="submit" form="targets" disabled={save.isPending} className="btn-primary !text-base">{save.isPending ? "Сохраняю…" : "Сохранить"}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
