"use client";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, useEffect, useState, useSyncExternalStore } from "react";
import { CosmicBackground } from "@/components/layout/CosmicBackground";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import apiClient from "@/lib/api-client";
import { useAuthStore } from "@/store/authStore";
import type { ApiClient } from "@/types/api";
import type { Kind } from "@/v2/lib/api";
import { useApp, useClients } from "@/v2/lib/app";
import { useRemembered } from "@/v2/lib/store";
import { CLASSES } from "@/v2/lib/words";
import { Icon } from "./bits";

const NAV: [title: string, icon: string, href: string][] = [["Центр управления", "rocket_launch", "/v2"], ["Портфель", "pie_chart", "/v2/portfolio"], ["Настройки", "settings", "/v2/settings"]];
const never = () => () => {};
/** With a number when there are several of the kind in `all`. */
export const clientName = (c: ApiClient, all: ApiClient[] = []) => `${c.is_sandbox ? "Песочница" : "Реальный счёт"}${all.filter((x) => x.is_sandbox === c.is_sandbox).length > 1 ? ` №${c.id}` : ""}`;

/** The frame around every screen of the new version. `look` goes to <html>: dialogs are drawn outside of this tree. */
export function Shell({ children, look }: { children: React.ReactNode; look: string }) {
  const path = usePathname(), router = useRouter(), signedIn = useAuthStore((s) => s.isAuthenticated);
  const inBrowser = useSyncExternalStore(never, () => true, () => false); // the login is kept in the browser only
  const { clients } = useClients();
  useLayoutEffect(() => {
    const { classList } = document.documentElement, names = look.split(" "), lang = document.documentElement.lang;
    classList.add(...names);
    document.documentElement.lang = "ru";
    return () => { classList.remove(...names); document.documentElement.lang = lang; };
  }, [look]);
  const atLogin = path === "/v2/login", newcomer = clients?.length === 0;
  useEffect(() => {
    if (!inBrowser || atLogin) return;
    if (!signedIn) router.replace("/v2/login");
    else if (newcomer && path !== "/v2/settings") router.replace("/v2/settings");
  }, [inBrowser, atLogin, signedIn, newcomer, path, router]);
  if (atLogin) return children;
  if (!inBrowser || !signedIn) return null;
  const items = (mobile: boolean) => NAV.map(([title, icon, href]) => {
    const size = mobile ? "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-center text-[11px] font-semibold leading-tight" : "flex min-h-11 items-center text-sm font-medium";
    const here = path === href || (path === "/v2/trades" && href === "/v2") || (path.startsWith("/v2/instrument") && href === "/v2/portfolio");
    return <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`${size} ${here ? "text-coral" : "text-text-secondary hover:text-text-primary"}`}>{mobile && <Icon name={icon} />}{title}</Link>;
  });
  return (
    <>
      <CosmicBackground />
      <header className="header">
        <div className="container-app flex h-16 items-center justify-between gap-2">
          <Link href="/v2" className="font-display text-2xl tracking-wider text-primary">TRACKFOLIO</Link>
          <nav aria-label="Разделы" className="hidden gap-8 md:flex">{items(false)}</nav>
          <div className="flex items-center gap-2">
            <Connection />
            <Find />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="container-app pb-24 pt-5 md:py-10">{children}</main>
      <nav aria-label="Разделы" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-card px-1 pb-[env(safe-area-inset-bottom)] md:hidden">{items(true)}</nav>
    </>
  );
}

/** Whose money is on the screens: it must be seen at once whether it is real. */
function Connection() {
  const { client, clients } = useClients(), { set } = useRemembered();
  const router = useRouter(), queries = useQueryClient(), logout = useAuthStore((s) => s.logout);
  const leave = async () => {
    await apiClient.post("/logout").catch(() => null); // the browser forgets the login anyway
    logout();
    queries.clear();
    router.replace("/v2/login");
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Подключение: ${client ? clientName(client) : "нет"}`} className={`flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-sm font-bold ${client && !client.is_sandbox ? "border-[var(--good)] text-[var(--good)]" : "border-dashed border-[var(--warn)] text-[var(--warn)]"}`}>
        <Icon name={client && !client.is_sandbox ? "account_balance" : "science"} className="!text-lg" /><span className="max-[419px]:sr-only">{client ? clientName(client) : "Счёт"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={12} className="w-64">
        {!!clients?.length && <><DropdownMenuLabel>Подключения</DropdownMenuLabel>
          {clients.map((c) => (
            <DropdownMenuItem key={c.id} className="min-h-11 justify-between" onSelect={() => set({ clientId: c.id, pick: null })}>{clientName(c, clients)}{c.id === client?.id && <Icon name="check" className="!text-lg" />}</DropdownMenuItem>
          ))}
          <DropdownMenuSeparator /></>}
        <DropdownMenuItem className="min-h-11" onSelect={() => router.push("/dashboard")}>Текущая версия</DropdownMenuItem>
        <DropdownMenuItem className="min-h-11" onSelect={leave}>Выйти</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Looks through the portfolio, the trades and the channel. */
function Find() {
  const { data } = useApp();
  const [open, setOpen] = useState(false), [text, setText] = useState("");
  if (!data) return null;
  const known = new Map<string, { ticker: string; name: string; kind?: Kind }>();
  for (const p of [...data.positions, ...data.plan.trades, ...(data.channel?.papers ?? []).map(({ figi, ticker, name }) => ({ figi, ticker: ticker ?? "", name, kind: undefined }))])
    if (p.figi && !known.has(p.figi)) known.set(p.figi, p);
  const asked = text.trim().toLowerCase(), found = [...known].filter(([, { ticker, name }]) => `${ticker} ${name}`.toLowerCase().includes(asked)).sort((a, b) => a[1].name.localeCompare(b[1].name, "ru"));
  return (
    <Dialog open={open} onOpenChange={(on) => { setOpen(on); setText(""); }}>
      <DialogTrigger className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg bg-[rgba(128,128,128,0.1)] text-sm font-bold text-text-primary hover:bg-border lg:px-4"><Icon name="search" /><span className="sr-only lg:not-sr-only">Найти бумагу</span></DialogTrigger>
      <DialogContent className="!top-4 !translate-y-0 !border-border content-start md:!top-24">
        <DialogTitle>Найти бумагу</DialogTitle>
        <DialogDescription>В портфеле и в канале</DialogDescription>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} aria-label="Название или тикер" placeholder="Название или тикер" className="input" />
        <ul className="max-h-[50dvh] divide-y divide-border overflow-y-auto">
          {found.map(([figi, { ticker, name, kind }]) => <li key={figi}><Link href={`/v2/instrument/${figi}`} onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-between gap-3 px-1 py-2 hover:text-coral"><span><b className="block leading-snug">{name}</b><span className="text-xs text-text-secondary">{ticker}{kind && ` · ${CLASSES[kind]}`}</span></span><Icon name="chevron_right" className="text-text-secondary" /></Link></li>)}
          {!found.length && <li className="py-6 text-center text-text-secondary">Не нашёл</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
