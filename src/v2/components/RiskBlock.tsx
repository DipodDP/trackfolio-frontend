"use client";
import Link from "next/link";
import { StatCard } from "@/components/dashboard/StatCard";
import type { Overview, RiskPart } from "@/v2/lib/api";
import { pct, profits, rub } from "@/v2/lib/words";
import { RiskBreakdown } from "./RiskBreakdown";

const PIECES = [["Акции", "high", "shares", "bg-primary"], ["Фонды", "high", "etf", "bg-coral"], ["Корп. облигации", "low", "corp_bonds", "bg-warning"], ["ОФЗ", "low", "gov_bonds", "bg-success"], ["Денежные фонды", "low", "etf", "bg-teal-300"]] as const;

/** The middle of Mission Control as the current version shows it: same layout and figures of the server, in Russian and in whole roubles. */
export function RiskBlock({ data }: { data: Overview }) {
  const { total, cash, positions, structure } = data;
  const segments = (parts: { high: RiskPart | null; low: RiskPart | null }) => PIECES.map(([label, riskType, key, color]) => {
    const part = parts[riskType], inside = Number(part?.component_proportions[key] ?? 0) * 100;
    return { label, value: inside * Number(part?.proportion_in_portfolio ?? 0), displayValue: inside, color, riskType };
  });
  const current = segments({ high: structure.current_high_risk, low: structure.current_low_risk }), target = segments({ high: structure.plan_high_risk, low: structure.plan_low_risk });
  const drawn = (s: typeof current) => s.filter((x) => x.value > 0); // an empty segment still takes 8 px of padding
  const legend = current.map((s, i) => ({ ...s, empty: s.value + target[i].value <= 0 })).filter((s, i) => i < 4 || !s.empty);
  const profit = profits(data), invested = positions.reduce((s, p) => s + p.cost * p.quantity, 0);
  return (
    <div className="[&_h2]:!uppercase [&_h2]:![font-family:var(--font-v2-title)]">
      <div className="num mb-6 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-3">
        <StatCard title="Весь портфель" value={rub(total)} subtitle={`Вложено: ${rub(invested)}${total ? ` (${pct(invested / total, 2)} портфеля)` : ""}`} />
        <StatCard title="Прибыль" value={rub(profit.total, true)} subtitle={profit.note} change={profit.share === undefined ? undefined : { value: pct(profit.share, 2, true), isPositive: profit.total >= 0 }} icon="trending_up" accentColor="success" />
        <StatCard title="Свободные деньги" value={rub(cash)} subtitle={total ? `${pct(cash / total, 1)} портфеля` : undefined} accentColor="coral" />
      </div>
      <RiskBreakdown analysis={structure} allocationSegments={{ current: drawn(current), target: drawn(target) }} legendItems={legend}
        note={`Свободные деньги не входят: ${rub(cash)}.${structure.plan_high_risk ? "" : " Цель не задана: укажи профиль риска."}`}
        action={<Link href="/settings/risk-profile" className="flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-bold hover:border-coral"><span aria-hidden className="material-symbols-outlined !text-lg">tune</span>Изменить</Link>} />
    </div>
  );
}
