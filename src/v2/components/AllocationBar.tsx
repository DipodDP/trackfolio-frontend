// The bar of the main app: same figures, the words and the number format are Russian. Below 1024 px the label stands on the tint above the bar.
import { pct } from "@/v2/lib/words";

export interface AllocationSegment {
  label: string;
  value: number; // Portfolio-scaled percentage (for width)
  displayValue: number; // Raw bucket-internal percentage (for display text)
  color: string;
  riskType: "high" | "low";
}

export function AllocationBar({ label, segments }: { label: string; segments: AllocationSegment[] }) {
  return (
    <div className="lg:flex lg:items-center lg:gap-4">
      <span className="w-32 shrink-0 text-sm text-text-secondary max-lg:hidden">{label}</span>
      <div className="flex h-6 overflow-hidden rounded lg:flex-1">
        {segments.map(({ label: name, value, displayValue, color, riskType }, i) => (
          <div key={name} style={{ width: `${value}%` }} className={`${color} num flex items-center justify-end pr-2 text-xs font-medium ${color.includes("300") ? "text-zinc-800" : "text-white"} ${riskType === "low" && segments[i - 1]?.riskType === "high" ? "border-l-2 border-background" : ""}`}>
            {/* A narrow piece has no room for its number on a phone; the table below has it */}
            {displayValue > 0 && <span className={value < 18 ? "max-lg:hidden" : ""}>{pct(displayValue / 100, 1)}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AllocationLegend({ items }: { items: { label: string; color: string; empty: boolean }[] }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-secondary lg:mt-6 lg:justify-center lg:gap-x-6">
      {items.map(({ label, color, empty }) => <div key={label} className={`flex items-center ${empty ? "max-lg:hidden" : ""}`}><span className={`mr-2 h-3 w-3 rounded-sm ${color}`} />{label}</div>)}
    </div>
  );
}
