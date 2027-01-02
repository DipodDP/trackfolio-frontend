import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import MockAdapter from "axios-mock-adapter";
import Settings from "@/app/v2/settings/page";
import apiClient from "@/lib/api-client";
import { useAuthStore } from "@/store/authStore";
import { useRemembered } from "@/v2/lib/store";

const api = new MockAdapter(apiClient);
const connection = (id: number) => ({ id, is_sandbox: true, created_at: "2026-12-01T10:00:00Z" });
let left: number[];

beforeEach(() => {
  left = [3, 9];
  api.reset();
  useRemembered.setState({ clientId: 9, accounts: {}, lastAccount: {}, pick: null });
  useAuthStore.setState({ isAuthenticated: true });
  api.onGet("/api-clients").reply(() => [200, { data: left.map(connection) }]);
  api.onGet(/accounts$/).reply(200, { accounts: [] });
  api.onGet(/overview$/).reply(200, { accounts: [], channel: null });
  api.onDelete("/api-clients/9").reply(() => { left = [3]; return [204]; });
  render(<QueryClientProvider client={new QueryClient()}><Settings /></QueryClientProvider>);
});

it("deletes a connection only after a yes and goes on with another one", async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Удалить: Песочница №9" }));
  const sheet = await screen.findByRole("dialog");
  expect(sheet).toHaveTextContent("Бумаги и деньги у брокера останутся");
  expect(api.history.delete).toHaveLength(0);
  fireEvent.click(within(sheet).getByRole("button", { name: "Удалить" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.history.delete.map((r) => r.url)).toEqual(["/api-clients/9"]);
  expect(await screen.findByRole("radio", { name: /^Песочница/ })).toBeChecked();
  expect(screen.queryByText("Песочница №9")).toBeNull();
  await waitFor(() => expect(api.history.get.at(-1)?.url).not.toContain("/9/"));
});

it("keeps the connection when the user changes their mind", async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Удалить: Песочница №3" }));
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Отмена" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.history.delete).toHaveLength(0);
});
