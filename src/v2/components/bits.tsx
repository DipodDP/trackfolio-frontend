"use client";
import Link from "next/link";
import { Skeleton } from "@/components/ui/Skeleton";
import { trouble } from "@/v2/lib/api";
import { useApp } from "@/v2/lib/app";

export const Icon = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden className={`material-symbols-outlined shrink-0 ${className}`}>{name}</span>
);

export const Panel = ({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) => (
  <section className={`rounded-xl border border-border bg-card p-4 sm:p-5 ${className}`}>
    {title && <h2 className="mb-3 text-base">{title}</h2>}
    {children}
  </section>
);

export const Title = ({ children, back, note }: { children: React.ReactNode; back: string; note?: string }) => (
  <header className="mb-5 flex items-start gap-2">
    <Link href={back} aria-label="Назад" className="-ml-2 flex h-10 w-10 items-center justify-center rounded-lg hover:bg-card"><Icon name="arrow_back" /></Link>
    <div className="min-w-0">
      <h1 className="text-h4 leading-10">{children}</h1>
      {note && <p className="text-sm text-text-secondary">{note}</p>}
    </div>
  </header>
);

export const Heading = ({ children, note }: { children: React.ReactNode; note?: string }) => (
  <header>
    <h1 className="text-[26px] uppercase leading-tight text-primary md:text-[40px]">{children}</h1>
    {note && <p className="num text-text-secondary">{note}</p>}
  </header>
);

export const Alert = ({ children }: { children?: React.ReactNode }) => (children ? <p role="alert" className="text-sm font-semibold text-[var(--bad)]">{children}</p> : null);

/** Stands in for a screen until there is something to show, and says why there is nothing. */
export function Loading() {
  const { error, refetch, isFetching } = useApp();
  if (error && !isFetching)
    return (
      <div role="alert" className="rounded-xl border border-error bg-card p-5">
        <p>{trouble(error, { 404: "У брокера нет открытых счетов" })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => refetch()} className="btn-outline">Попробовать ещё раз</button>
          <Link href="/v2/settings" className="btn-outline">Настройки</Link>
        </div>
      </div>
    );
  return <div className="space-y-4" role="status" aria-label="Загрузка"><Skeleton className="h-10 w-48" /><Skeleton className="h-40 w-full" /><Skeleton className="h-64 w-full" /></div>;
}

/** One figure, and what it becomes. */
export const Change = ({ title, to }: { title: string; to: string }) => (
  <div className="num flex items-baseline justify-between gap-3 py-2 text-sm"><span className="text-text-secondary">{title}</span><b className="whitespace-nowrap">{to}</b></div>
);

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-lg border border-border bg-card p-1">
      {options.map(([key, title]) => (
        <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => onChange(key)}
          className={`min-h-10 flex-1 rounded-md px-3 text-sm font-semibold transition-colors ${value === key ? "bg-border text-text-primary" : "text-text-secondary hover:text-text-primary"}`}>
          {title}
        </button>
      ))}
    </div>
  );
}
