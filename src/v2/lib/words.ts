import type { Account, Answered, ChannelCheck, ChannelProblem, Kind, Overview, Position, SkipCode, Trade } from "./api";

const rub0 = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
const minus = (s: string) => s.replace("-", "−");
export const rub = (v: number, sign = false) => `${sign && Math.round(v) > 0 ? "+" : ""}${minus(rub0.format(Math.round(v) || 0))}\u00a0₽`;
export const price = (v: number) => `${minus(new Intl.NumberFormat("ru-RU", { maximumFractionDigits: v < 10 ? 4 : 2 }).format(v))}\u00a0₽`;
export const pct = (v: number, digits = 0, sign = false) =>
  `${sign && v > 0 ? "+" : ""}${minus(new Intl.NumberFormat("ru-RU", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v * 100))}%`;
/** A share without a useless zero: 5%, 5,3%. */
export const share = (v: number) => pct(v, Math.round(v * 1000) % 10 ? 1 : 0);
export const day = (iso: string, year = false) =>
  new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) }).replace(" г.", "");
export const time = (iso: string) => new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
/** «28 декабря в 10:00» */
export const when = (iso: string) => `${day(iso)} в ${time(iso)}`;
export const plural = (n: number, one: string, few: string, many: string) =>
  `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many}`;
export const trades = (n: number) => plural(n, "сделка", "сделки", "сделок");
export const deals = (n: number) => plural(n, "сделку", "сделки", "сделок");
export const papers = (n: number) => plural(n, "бумага", "бумаги", "бумаг");
/** «Почта» becomes «Почту». */
export const whom = (name: string) => name.replace(/^(\S*)([ая])(?=\s|$)/, (_, stem, end) => stem + (end === "а" ? "у" : "ю"));

/** All OFZ are one class whatever the coupon. */
export const CLASSES: Record<Kind, string> = { shares: "Акции", funds: "Фонды", gov: "ОФЗ", floaters: "ОФЗ", corp: "Корп. облигации", cash: "Денежные фонды" };
export const isBond = (kind: Kind) => kind === "gov" || kind === "floaters" || kind === "corp";
/** The default goal and stop say nothing about a bond or a money market fund. */
export const isAimed = (p: Position) => p.kind === "shares" || p.kind === "funds" || p.own.some((k) => k !== "weight");

/** The first purchase of a paper that the channel names without a share. */
export const BASE_SHARE = 0.05;

const SKIPPED: Record<SkipCode, string> = {
  LOW_UPSIDE: "до цели канала меньше 20%", QUALIFIED_ONLY: "только для квалифицированных", NOT_TRADED: "не торгуется через приложение", NO_PRICE: "нет цены",
};

/** The papers that the targets ask for and that are not bought, by reason. */
export const barred = ({ plan }: Overview) =>
  [...new Set(plan.skipped.map((s) => s.code))].map((code) => [SKIPPED[code], plan.skipped.filter((s) => s.code === code)] as const);

export const accountName = (a: Pick<Account, "id" | "name">) => a.name || `Счёт ${a.id.slice(-4)}`;
/** The accounts that owe money to the broker. */
export const debt = (accounts: Account[]) => accounts.filter((a) => Math.round(a.cash) < 0).map((a) => `${accountName(a)}: ${rub(a.cash)}`).join(", ");

/** The profit with that of the papers sold out. A share of the money invested says something about the present papers only. */
export function profits({ positions, closed_profit: sold = 0 }: Overview): { total: number; share?: number; note?: string } {
  const held = positions.reduce((s, p) => s + p.profit, 0), invested = positions.reduce((s, p) => s + p.cost * p.quantity, 0), share = invested ? held / invested : undefined;
  if (!Math.round(sold)) return { total: held + sold, share };
  return { total: held + sold, note: `В портфеле ${rub(held, true)}${share === undefined ? "" : ` (${pct(share, 2, true)})`}, проданные ${rub(sold, true)}` };
}

const UNREAD: Record<ChannelProblem, string> = {
  login: "Канал не читается: бот не принял логин", chat: "Канал не читается: бот его не видит",
  telegram: "Telegram не ответил, повторю через полчаса", model: "Новые сообщения не разобраны, повторю через полчаса",
};
/** Why new ideas may be missing, or nothing. The server checks every half an hour, three misses in a row mean that it has stopped. */
export function unread(check: ChannelCheck | null | undefined, now = new Date()): string {
  if (!check) return "";
  if (+now - +new Date(check.checked_at) > 100 * 60_000) return `Канал не проверялся с ${day(check.checked_at)}, ${time(check.checked_at)}`;
  return check.problem ? UNREAD[check.problem] : "";
}

/** What to show in place of the ideas: the first reading takes the whole history, and they appear after it. */
export const reading = (check: ChannelCheck | null | undefined) =>
  check?.history_read_to ? `Читаю историю канала: дошёл до ${day(check.history_read_to, true)}` : "Идеи канала ещё не прочитаны";

const isAll = (t: Pick<Trade, "weight_after">) => t.weight_after <= 0.0005;
export const verb = (t: Pick<Trade, "side" | "weight_now" | "weight_after">) => (t.side === "buy" ? (t.weight_now > 0 ? "Докупить" : "Купить") : isAll(t) ? "Продать" : "Сократить");
export const question = (t: Trade, amount: number) =>
  `${t.side === "buy" ? "Покупаю" : isAll(t) ? "Продаю" : "Продаю часть:"} ${t.side === "sell" && !isAll(t) ? t.name : whom(t.name)} на ${rub(amount)}?`;

/** Where this trade leads and who asks for it. The user has to know it before answering. */
export function reason(t: Trade, { channel, positions, plan }: Overview): { text: string; note: string } {
  const said = channel?.papers.find((p) => p.figi === t.figi), target = positions.find((p) => p.figi === t.figi)?.target ?? said?.weight ?? null;
  const now = t.weight_now > 0 ? `, у тебя ${share(t.weight_now)}` : "";
  if (t.cause === "own") return { text: target === 0 ? "Твоя цель: не держать эту бумагу." : `Доля ${t.side === "buy" ? "ниже" : "выше"} твоей цели.`, note: `Сейчас ${share(t.weight_now)}, станет ${share(t.weight_after)}` };
  const words = t.comment?.trim();
  return {
    text: words || (said?.status === "closed" ? "Канал закрыл эту идею." : `Доля ${t.side === "buy" ? "ниже" : "выше"}, чем в канале.`),
    note: said?.status === "closed" ? `Канал закрыл идею${now}` : `В канале ${said?.weight != null ? share(said.weight) : "доля не названа"}${now}${plan.wanted[t.figi] ? ". Денег хватает не на всё" : ""}`,
  };
}

/** What happens to a paper that has no trade now, and why it stays away from its target. */
export function fate(figi: string, target: number | null, { answered, plan }: Overview): { title: string; note?: string } {
  const answer = answered.find((a) => a.figi === figi), barred = plan.skipped.find((s) => s.figi === figi);
  if (answer) return answer.answer === "later" ? { title: "Отложено", note: answer.until ? `до ${when(answer.until)}` : undefined } : { title: "Отказ" };
  if (target === null) return { title: "Не трогаем" };
  if (plan.wanted[figi]) return { title: "Нет денег", note: `нужно ${rub(plan.wanted[figi])}` };
  if (barred) return { title: "Не покупаем", note: SKIPPED[barred.code] };
  return { title: "Держим" };
}

/** How much of the trade one account can take: it pays with its own money and sells its own papers. */
export function onAccount(t: Trade, account: Account, fee: number): { lots: number; amount: number } {
  const room = t.side === "buy" ? account.cash / (t.price * t.lot * (1 + fee)) : (account.holdings[t.figi] ?? 0) / t.lot;
  const lots = Math.max(0, Math.min(t.lots, Math.floor(room + 1e-9)));
  return { lots, amount: lots * t.lot * t.price };
}

/** The account to offer first: the last used one if it can take the whole trade, else the one that takes the most. */
export function firstAccount(t: Trade, accounts: Account[], last: string | undefined, fee: number): Account | undefined {
  const lots = (a: Account) => onAccount(t, a, fee).lots, used = accounts.find((a) => a.id === last);
  if (used && lots(used) === t.lots) return used;
  return [...accounts].sort((a, b) => lots(b) - lots(a) || +(b.id === last) - +(a.id === last))[0];
}

/** Working days only, at the time the exchange opens. */
// ponytail: weekends and the New Year holidays only; take the rest from the broker's trading schedule
export function opening(days: number, from = new Date()): string {
  const at = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days, 10);
  while ([0, 6].includes(at.getDay()) || (at.getMonth() === 0 && [1, 2, 7].includes(at.getDate()))) at.setDate(at.getDate() + 1);
  return at.toISOString();
}

export const postponed = (answered: Answered[]) => answered.filter((a) => a.answer === "later").sort((a, b) => (a.until ?? "").localeCompare(b.until ?? ""));
