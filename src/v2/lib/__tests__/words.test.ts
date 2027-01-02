import type { Account, Overview, Trade } from "../api";
import { barred, debt, fate, firstAccount, onAccount, opening, profits, question, reading, reason, rub, share, unread, verb } from "../words";

const trade = (extra: Partial<Trade> = {}): Trade => ({
  figi: "F", ticker: "T", name: "Почта", kind: "shares", side: "buy", lots: 10, lot: 10, quantity: 100, price: 50, amount: 5000,
  weight_now: 0, weight_after: 0.05, cause: "channel", comment: null, message_id: 1, target_price: null, crisis: 0.1, ...extra,
});
const account = (id: string, cash: number, held = 0): Account => ({ id, name: id, cash, holdings: held ? { F: held } : {} });
const overview = (extra: object = {}, plan: object = {}) =>
  ({ positions: [], answered: [], channel: null, plan: { trades: [], skipped: [], wanted: {}, ...plan }, ...extra }) as unknown as Overview;
const said = (weight: number | null, status = "open") => ({ channel: { papers: [{ figi: "F", weight, status }] } });

describe("numbers", () => {
  it("are whole roubles with a real minus and never a minus zero", () => {
    expect(rub(-1234.4)).toBe("−1\u00a0234\u00a0₽");
    expect(rub(-0.3)).toBe("0\u00a0₽");
    expect(rub(12, true)).toBe("+12\u00a0₽");
    expect([share(0.05), share(0.053)]).toEqual(["5%", "5,3%"]);
  });
});

describe("the channel", () => {
  const now = new Date(2026, 5, 1, 12, 0), at = (hours: number) => new Date(2026, 5, 1, hours, 0).toISOString();

  it("is mentioned only when it is not read", () => {
    expect(unread(undefined, now)).toBe(""); // a server without this answer
    expect(unread(null, now)).toBe("");
    expect(unread({ checked_at: at(11), problem: null }, now)).toBe("");
    expect(unread({ checked_at: at(11), problem: "chat" }, now)).toBe("Канал не читается: бот его не видит");
  });

  it("says how far the first reading has got", () => {
    expect(reading(null)).toBe("Идеи канала ещё не прочитаны");
    expect(reading({ checked_at: at(11), problem: null, history_read_to: "2025-03-05T10:00:00Z" })).toBe("Читаю историю канала: дошёл до 5 марта 2025");
  });

  it("does not stay silent when the checks have stopped", () => {
    expect(unread({ checked_at: at(8), problem: null }, now)).toBe("Канал не проверялся с 1 июня, 08:00");
  });
});

describe("a trade", () => {
  it("is asked about in plain words", () => {
    expect(question(trade(), 5000)).toBe("Покупаю Почту на 5\u00a0000\u00a0₽?");
    expect(question(trade({ side: "sell", weight_now: 0.1 }), 5000)).toBe("Продаю часть: Почта на 5\u00a0000\u00a0₽?");
    expect(question(trade({ side: "sell", weight_now: 0.1, weight_after: 0 }), 5000)).toBe("Продаю Почту на 5\u00a0000\u00a0₽?");
    expect([verb(trade()), verb(trade({ weight_now: 0.02 })), verb(trade({ side: "sell" })), verb(trade({ side: "sell", weight_after: 0 }))]).toEqual(["Купить", "Докупить", "Сократить", "Продать"]);
  });

  it("gives the channel's words, or says how far the share is", () => {
    expect(reason(trade({ comment: "Хорошие дивиденды" }), overview(said(0.05)))).toEqual({ text: "Хорошие дивиденды", note: "В канале 5%" });
    expect(reason(trade({ weight_now: 0.02 }), overview(said(0.05)))).toEqual({ text: "Доля ниже, чем в канале.", note: "В канале 5%, у тебя 2%" });
    expect(reason(trade({ side: "sell", weight_now: 0.02 }), overview(said(null, "closed")))).toEqual({ text: "Канал закрыл эту идею.", note: "Канал закрыл идею, у тебя 2%" });
  });

  it("does not put the user's own wish into the channel's mouth", () => {
    const mine = reason(trade({ cause: "own", comment: "Канал пишет", side: "sell", weight_now: 0.1, weight_after: 0.05 }), overview(said(0.1)));
    expect(mine).toEqual({ text: "Доля выше твоей цели.", note: "Сейчас 10%, станет 5%" });
  });
});

describe("an account", () => {
  it("pays with its own money, the fee included, in whole lots", () => {
    expect(onAccount(trade(), account("a", 5015), 0.003)).toEqual({ lots: 10, amount: 5000 });
    expect(onAccount(trade(), account("a", 5014), 0.003)).toEqual({ lots: 9, amount: 4500 });
    expect(onAccount(trade(), account("a", -100), 0.003).lots).toBe(0);
  });

  it("sells only what it holds", () => {
    expect(onAccount(trade({ side: "sell" }), account("a", 0, 39), 0.003).lots).toBe(3);
    expect(onAccount(trade({ side: "sell" }), account("a", 0), 0.003).lots).toBe(0);
  });

  it("is the last used one while it can take the whole trade", () => {
    const accounts = [account("rich", 9000), account("last", 6000), account("poor", 100)];
    expect(firstAccount(trade(), accounts, "last", 0.003)?.id).toBe("last");
    expect(firstAccount(trade(), accounts, "poor", 0.003)?.id).toBe("rich");
    expect(firstAccount(trade(), accounts, undefined, 0.003)?.id).toBe("rich");
    expect(firstAccount(trade(), [], undefined, 0.003)).toBeUndefined();
  });
});

describe("a paper without a trade", () => {
  it("says why", () => {
    expect(fate("F", null, overview()).title).toBe("Не трогаем");
    expect(fate("F", 0.05, overview()).title).toBe("Держим");
    expect(fate("F", 0.05, overview({}, { wanted: { F: 5000 } }))).toEqual({ title: "Нет денег", note: "нужно 5\u00a0000\u00a0₽" });
    expect(fate("F", 0.05, overview({}, { skipped: [{ figi: "F", code: "LOW_UPSIDE" }] })).note).toBe("до цели канала меньше 20%");
    expect(fate("F", 0.05, overview({ answered: [{ figi: "F", answer: "declined", until: null }] })).title).toBe("Отказ");
  });
});

describe("what is not to be missed on the main screen", () => {
  it("names the papers that are not bought, by reason", () => {
    const paper = (figi: string, code: string) => ({ figi, name: figi, ticker: figi, code });
    const skipped = [paper("A", "QUALIFIED_ONLY"), paper("B", "LOW_UPSIDE"), paper("C", "QUALIFIED_ONLY")];
    expect(barred(overview({}, { skipped })).map(([why, list]) => [why, list.map((p) => p.figi)])).toEqual([
      ["только для квалифицированных", ["A", "C"]], ["до цели канала меньше 20%", ["B"]],
    ]);
  });

  it("tells about a debt on any account", () => {
    expect(debt([account("Первый", 9000), account("Второй", -1434.2)])).toBe("Второй: −1\u00a0434\u00a0₽");
    expect(debt([account("Первый", 0), account("Второй", -0.4)])).toBe("");
  });

  it("counts the profit of the sold papers too", () => {
    const positions = [{ profit: 100, cost: 50, quantity: 20 }, { profit: -50, cost: 100, quantity: 10 }];
    expect(profits(overview({ positions }))).toEqual({ total: 50, share: 0.025 }); // an older server
    expect(profits(overview({ positions, closed_profit: 0.2 }))).toEqual({ total: 50.2, share: 0.025 });
    expect(profits(overview({ positions, closed_profit: -500 }))).toEqual({ total: -450, note: "В портфеле +50\u00a0₽ (+2,50%), проданные −500\u00a0₽" });
    expect(profits(overview({ closed_profit: -500 }))).toEqual({ total: -500, note: "В портфеле 0\u00a0₽, проданные −500\u00a0₽" });
  });
});

describe("the next opening", () => {
  it("skips weekends and the New Year", () => {
    const local = (iso: string) => new Date(iso).toLocaleString("sv");
    expect(local(opening(1, new Date(2026, 11, 25, 18)))).toBe("2026-12-28 10:00:00");
    expect(local(opening(1, new Date(2026, 11, 31, 9)))).toBe("2027-01-04 10:00:00");
    expect(local(opening(1, new Date(2026, 11, 28, 23, 59)))).toBe("2026-12-29 10:00:00");
  });
});
