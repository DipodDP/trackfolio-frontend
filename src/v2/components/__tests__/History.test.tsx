import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import MockAdapter from "axios-mock-adapter";
import apiClient from "@/lib/api-client";
import { useAuthStore } from "@/store/authStore";
import { useRemembered } from "@/v2/lib/store";
import { History } from "../History";

const api = new MockAdapter(apiClient);
const paper = { figi: "F", name: "Почта", currency: "RUB" };

it("shows the fee inside its trade", async () => {
  useRemembered.setState({ clientId: null, accounts: {}, lastAccount: {}, pick: null });
  useAuthStore.setState({ isAuthenticated: true });
  api.onGet("/api-clients").reply(200, { data: [{ id: 3, is_sandbox: true }] });
  api.onGet("/api-clients/3/overview").reply(200, { positions: [], answered: [] });
  api.onGet("/api-clients/3/history").reply(200, [
    { ...paper, id: "1", at: "2027-01-02T12:09:00Z", type: "buy", quantity: 200, payment: -191_800, fee: -96 },
    { ...paper, id: "2", at: "2027-01-02T12:08:00Z", type: "sell", quantity: 10, payment: 5_000, fee: 0 },
  ]);
  render(<QueryClientProvider client={new QueryClient()}><History /></QueryClientProvider>);
  const [bought, sold] = (await screen.findAllByRole("listitem")).map((row) => row.textContent?.replace(/\s/g, " "));
  expect(bought).toMatch(/^Куплено: Почта.*200 шт\.−191 800 ₽Комиссия−96 ₽$/);
  expect(sold).toMatch(/^Продано: Почта.*\+5 000 ₽$/);
});
