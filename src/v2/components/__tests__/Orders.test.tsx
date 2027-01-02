import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import MockAdapter from "axios-mock-adapter";
import apiClient from "@/lib/api-client";
import { useAuthStore } from "@/store/authStore";
import type { Overview } from "@/v2/lib/api";
import { useApp } from "@/v2/lib/app";
import { useRemembered } from "@/v2/lib/store";
import { type Answer, Orders } from "../Orders";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const seen = {
  trading: "sandbox", total: 100_000, cash: 60_000, positions: [], answered: [],
  accounts: [{ id: "a", name: "Первый", cash: 50_000, holdings: {} }, { id: "b", name: "Второй", cash: 10_000, holdings: {} }],
  channel: { papers: [{ figi: "F", ticker: "T", name: "Почта", status: "open", weight: 0.05, comment: "Растёт", target_price: null, message_id: 7 }] },
  plan: {
    trades: [{ figi: "F", ticker: "T", name: "Почта", kind: "shares", side: "buy", lots: 5, lot: 10, quantity: 50, price: 100, amount: 5_000, weight_now: 0, weight_after: 0.05, cause: "channel", comment: "Растёт", message_id: 7, target_price: null, crisis: 0.1 }],
    skipped: [], wanted: {}, short: 0, targets_total: 0.05, fee: 0.003, crisis: { now: 0.05, after: 0.1 }, shock: { now: 0, after: 0 },
  },
} as unknown as Overview;

const api = new MockAdapter(apiClient), onAnswer = jest.fn();
const sent = (method: "post" | "put") => api.history[method].map((r) => JSON.parse(r.data));

let done: Answer[] = [];
function Screen() {
  const { data } = useApp();
  return data ? <Orders data={data} done={done} onAnswer={onAnswer} onClose={jest.fn()} /> : null;
}

const open = async () => {
  render(<QueryClientProvider client={new QueryClient()}><Screen /></QueryClientProvider>);
  await screen.findByRole("heading", { name: /Покупаю Почту на 5\s000\s₽\?/ });
};

beforeEach(async () => {
  done = [];
  Object.defineProperty(globalThis.crypto, "randomUUID", { configurable: true, value: () => String(Math.random()) });
  window.scrollTo = jest.fn();
  api.reset();
  onAnswer.mockReset();
  useRemembered.setState({ clientId: null, accounts: {}, lastAccount: { 3: "b" }, pick: null });
  useAuthStore.setState({ isAuthenticated: true });
  api.onGet("/api-clients").reply(200, { data: [{ id: 1, is_sandbox: false }, { id: 3, is_sandbox: true }] });
  api.onGet("/api-clients/3/overview").reply(200, seen);
  await open();
});

it("asks about the sandbox first and buys on the account of the last trade", async () => {
  api.onPost("/api-clients/3/trades").reply(201, { order_id: "1", status: "fill", lots: 5, amount: 5_010 });
  expect(screen.getByRole("radio", { name: /Второй/ })).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Да, покупай" }));
  await waitFor(() => expect(onAnswer).toHaveBeenCalledWith({ figi: "F", made: { name: "Почта", side: "buy", amount: 5_010, filled: true } }));
  expect(sent("post")).toEqual([{ figi: "F", side: "buy", lots: 5, price: 100, account_id: "b", account_ids: [], idempotency_key: expect.any(String) }]);
});

it("trades on the account that the user has chosen and remembers it", async () => {
  api.onPost("/api-clients/3/trades").reply(201, { order_id: "1", status: "fill", lots: 5, amount: 5_000 });
  fireEvent.click(screen.getByRole("radio", { name: /Первый/ }));
  fireEvent.click(screen.getByRole("button", { name: "Да, покупай" }));
  await waitFor(() => expect(onAnswer).toHaveBeenCalled());
  expect(sent("post")[0].account_id).toBe("a");
  expect(useRemembered.getState().lastAccount[3]).toBe("a");
});

it("repeats an order without an answer under the same key, and a refused one under a new key", async () => {
  api.onPost("/api-clients/3/trades").replyOnce(504).onPost("/api-clients/3/trades").replyOnce(409).onPost("/api-clients/3/trades").reply(201, { lots: 5, amount: 5_000 });
  const yes = () => fireEvent.click(screen.getByRole("button", { name: "Да, покупай" }));
  yes();
  await screen.findByText("Брокер не отвечает. Попробуй позже");
  await waitFor(() => expect(screen.getByRole("button", { name: "Да, покупай" })).toBeEnabled());
  yes();
  await screen.findByText("План изменился. Проверь сделку ещё раз");
  await waitFor(() => expect(screen.getByRole("button", { name: "Да, покупай" })).toBeEnabled());
  yes();
  await waitFor(() => expect(onAnswer).toHaveBeenCalled());
  const keys = sent("post").map((r) => r.idempotency_key);
  expect(keys[1]).toBe(keys[0]);
  expect(keys[2]).not.toBe(keys[1]);
});

it("skips and refuses only this trade", async () => {
  api.onPut("/api-clients/3/trade-answers").reply(204);
  fireEvent.click(screen.getByRole("button", { name: /Пропустить/ }));
  await waitFor(() => expect(onAnswer).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole("button", { name: /^Нет/ })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: /^Нет/ }));
  await waitFor(() => expect(onAnswer).toHaveBeenCalledTimes(2));
  const trades = [{ figi: "F", message_id: 7 }];
  expect(sent("put")).toEqual([{ answer: "later", until: expect.any(String), trades }, { answer: "declined", trades }]);
});

it("says that the price has gone, and starts a new order then", async () => {
  api.onPost("/api-clients/3/trades").replyOnce(409, { code: "PRICE_MOVED" }).onPost("/api-clients/3/trades").reply(424, { code: "BROKER_TIMEOUT" });
  const yes = () => fireEvent.click(screen.getByRole("button", { name: "Да, покупай" }));
  for (const answer of ["Цена ушла больше чем на 1%, сделки не было. Попробуй позже", "Брокер не отвечает. Попробуй позже"]) {
    yes();
    await screen.findByText(answer);
    await waitFor(() => expect(screen.getByRole("button", { name: "Да, покупай" })).toBeEnabled());
  }
  yes();
  await waitFor(() => expect(sent("post")).toHaveLength(3));
  const keys = sent("post").map((r) => r.idempotency_key);
  expect(keys[1]).not.toBe(keys[0]); // that order is over
  expect(keys[2]).toBe(keys[1]); // this one may have been placed
});

it("keeps some money for a worse price", async () => {
  cleanup();
  const tight = [{ id: "a", name: "Первый", cash: 5_020, holdings: {} }];
  api.onGet("/api-clients/3/overview").reply(200, { ...seen, accounts: tight, plan: { ...seen.plan, reserve: 0.01303 } });
  render(<QueryClientProvider client={new QueryClient()}><Screen /></QueryClientProvider>);
  await screen.findByRole("heading", { name: /Покупаю Почту на 4\s000\s₽\?/ });
});

it("confirms the last trade above the next one", async () => {
  cleanup();
  done = [{ figi: "S", made: { name: "Сбербанк", side: "sell", amount: 110_435, filled: true } }];
  await open();
  expect(screen.getByRole("status")).toHaveTextContent(/Продано: Сбербанк\s*110\s435\s₽/);
  cleanup();
  done = [...done, { figi: "G", made: null }]; // the next one was skipped: the news is old
  await open();
  expect(screen.queryByText(/Продано/)).toBeNull();
});

it("opens the posts of the channel behind the trade", async () => {
  cleanup();
  const posts = [
    { id: 7, date: "2026-12-14T16:37:00Z", about: "Держат дальше", weight: 0.05, text: "Почта в портфеле 5%", link: "https://t.me/c/1/7" },
    { id: 3, date: "2026-05-06T10:00:00Z", about: "Взяли впервые", weight: null, text: "Берём Почту", link: null },
  ];
  const positions = [{ figi: "F", name: "Почта", quantity: 20, weight: 0.02, target: 0.05 }];
  api.onGet("/api-clients/3/overview").reply(200, { ...seen, positions, channel: { papers: [{ ...seen.channel!.papers[0], posts }] } });
  await open();
  fireEvent.click(screen.getByRole("button", { name: /Растёт.*Что писал канал/ }));
  const sheet = within(await screen.findByRole("dialog"));
  expect(sheet.getByText("После сделки").parentElement).toHaveTextContent("5% · 70 шт.");
  const [last, first] = sheet.getAllByRole("group");
  expect(last).toHaveTextContent("14 декабря 2026 · доля 5%");
  expect(last).toHaveAttribute("open");
  expect(within(last).getByRole("link", { name: "Открыть в Telegram" })).toHaveAttribute("href", "https://t.me/c/1/7");
  expect(first).toHaveTextContent(/6 мая 2026Взяли впервые/);
  expect(first).not.toHaveAttribute("open");
  expect(within(first).queryByRole("link")).toBeNull();
});
