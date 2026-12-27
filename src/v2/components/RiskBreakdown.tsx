// The block of the main app: same layout, colours and figures, the words and the number format are Russian.
// Below 1024 px the bars take the whole width, their labels stand on the tint above them, and the words of a narrow part wrap.
"use client";

import { Card } from "@/components/ui/Card";
import type { Structure } from "@/v2/lib/api";
import { pct } from "@/v2/lib/words";
import { AllocationBar, AllocationLegend, type AllocationSegment } from "./AllocationBar";
import { StructureTable } from "./StructureTable";

interface RiskBreakdownProps {
  analysis: Structure;
  allocationSegments: { current: AllocationSegment[]; target: AllocationSegment[] };
  legendItems: { label: string; color: string; empty: boolean }[];
  /** What the table leaves out: it counts papers only. */
  note: string;
  /** The way to change the shares: the main app has it on another page. */
  action: React.ReactNode;
}

const width = (value: string) => ({ "--w": `${Number(value) * 100}%` }) as React.CSSProperties;

function RiskTab({ title, now, plan, look }: { title: string; now: string; plan?: string; look: string }) {
  return (
    <div style={width(now)} className={`flex min-w-[4.75rem] flex-wrap content-start items-baseline justify-between gap-x-2 rounded-t-lg border-x border-t px-1.5 py-2 lg:px-3 ${look}`}>
      <span className="text-xs font-medium uppercase text-text-secondary lg:tracking-wide">{title}</span>
      <span className="num flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-text-primary">{pct(Number(now), 2)}{plan && <span className="whitespace-nowrap text-xs font-normal text-text-secondary">цель {pct(Number(plan), 2)}</span>}</span>
    </div>
  );
}

/** The tint between a tab and its bar. */
function RiskStripe({ label, high, low }: { label: string; high: string; low: string }) {
  return (
    <div className="relative flex gap-[2px] lg:pl-36">
      <span className="absolute bottom-1 left-2 text-sm text-text-secondary lg:hidden">{label}</span>
      <div style={width(high)} className="ml-[2px] h-8 w-[calc(var(--w)+4px)] min-w-[2px] border-x lg:h-4 border-primary/30 bg-primary/10" />
      <div style={width(low)} className="mr-[2px] h-8 w-[calc(var(--w)-2px)] min-w-4 shrink border-x lg:h-4 border-success/30 bg-success/10" />
    </div>
  );
}

export function RiskBreakdown({ analysis, allocationSegments, legendItems, note, action }: RiskBreakdownProps) {
  const { current_high_risk: high, current_low_risk: low } = analysis, planHigh = analysis.plan_high_risk, planLow = analysis.plan_low_risk;
  return (
    <Card className="p-4 md:p-6">
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold text-text-primary">Распределение риска</h2>{action}</div>
      <div className="flex gap-[2px] lg:pl-36">
        <RiskTab title="Высокий риск" now={high.proportion_in_portfolio} plan={planHigh?.proportion_in_portfolio} look="border-primary/30 bg-primary/10 ml-[2px] w-[calc(var(--w)+4px)]" />
        <RiskTab title="Низкий риск" now={low.proportion_in_portfolio} plan={planLow?.proportion_in_portfolio} look="border-success/30 bg-success/10 mr-[2px] w-[calc(var(--w)-2px)]" />
      </div>
      <RiskStripe label="Сейчас" high={high.proportion_in_portfolio} low={low.proportion_in_portfolio} />
      <AllocationBar label="Сейчас" segments={allocationSegments.current} />
      {planHigh && planLow && <RiskStripe label="Цель" high={planHigh.proportion_in_portfolio} low={planLow.proportion_in_portfolio} />}
      {planHigh && planLow && <AllocationBar label="Цель" segments={allocationSegments.target} />}
      <AllocationLegend items={legendItems} />
      <div className="mt-4 md:mt-6"><StructureTable data={analysis} /></div>
      <p className="mt-3 text-sm text-text-secondary">{note}</p>
    </Card>
  );
}
