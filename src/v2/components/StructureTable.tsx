// The table of the main app: same rows, columns and figures, the words and the number format are Russian. Added: the row of money market funds.
// On a phone six columns do not fit, so the share stands under the sum and the deviation under the name.
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { RiskPart, Structure } from "@/v2/lib/api";
import { pct, rub } from "@/v2/lib/words";

const ROWS: [risk: "low" | "high", title: string, key?: keyof RiskPart["components"]][] = [
  ["low", "Низкий риск"], ["low", "ОФЗ", "gov_bonds"], ["low", "Корп. облигации", "corp_bonds"], ["low", "Денежные фонды", "etf"],
  ["high", "Высокий риск"], ["high", "Акции", "shares"], ["high", "Фонды", "etf"],
];
const LOOK = {
  low: { part: "bg-success/10 border-l-4 border-success font-semibold", inside: "border-b border-success/30" },
  high: { part: "bg-primary/10 border-l-4 border-primary font-semibold", inside: "border-b border-primary/30" },
};
const wide = "hidden md:table-cell", under = "mt-0.5 block text-xs font-normal text-text-secondary md:hidden", figure = "whitespace-nowrap max-md:text-right";

/** The share of a part is counted from all papers, the share of a class from its part. */
const read = (part: RiskPart, key?: keyof RiskPart["components"]) => ({
  sum: Number(key ? part.components[key] ?? 0 : part.total_amount),
  share: Number(key ? part.component_proportions[key] ?? 0 : part.proportion_in_portfolio),
});

export function StructureTable({ data }: { data: Structure }) {
  return (
    <div className="num max-[359px]:[&_table]:text-[13px] [&_td]:max-md:px-1 [&_td]:max-md:py-2.5 [&_th]:max-md:px-1 md:max-lg:[&_:is(td,th)]:pr-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead><span className="md:hidden">Класс</span><span className="max-md:hidden">Инструмент</span></TableHead>
            <TableHead className={figure}><span className="md:hidden">Сейчас</span><span className="max-md:hidden">Сумма</span></TableHead>
            <TableHead className={wide}>Доля</TableHead>
            <TableHead className={figure}><span className="md:hidden">По плану</span><span className="max-md:hidden">Сумма по плану</span></TableHead>
            <TableHead className={wide}>Доля по плану</TableHead>
            <TableHead className={wide}>Отклонение</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map(([risk, title, key]) => {
            const now = read(data[`current_${risk}_risk`], key), plan = read(data[`plan_${risk}_risk`] ?? data[`current_${risk}_risk`], key), off = now.share - plan.share;
            const empty = key && now.sum + plan.sum < 1;
            if (empty && risk === "low" && key === "etf") return null; // the main app has no such row
            return (
              <TableRow key={risk + title} className={`${LOOK[risk][key ? "inside" : "part"]} ${empty ? "max-md:hidden" : ""}`}>
                <TableCell className={key ? "max-md:!pl-3 md:pl-8" : ""}>{title}{Math.abs(off) >= 0.00005 && <span className={under}>отклонение {pct(off, 2, off > 0)}</span>}</TableCell>
                <TableCell className={figure}>{rub(now.sum)}<span className={under}>{pct(now.share, 2)}</span></TableCell>
                <TableCell className={wide}>{pct(now.share, 2)}</TableCell>
                <TableCell className={figure}>{rub(plan.sum)}<span className={under}>{pct(plan.share, 2)}</span></TableCell>
                <TableCell className={wide}>{pct(plan.share, 2)}</TableCell>
                <TableCell className={wide}>{pct(off, 2)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
