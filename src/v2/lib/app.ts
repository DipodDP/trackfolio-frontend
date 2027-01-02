"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/authStore";
import type { ApiClient } from "@/types/api";
import { codeOf, type Overview, v1, v2 } from "./api";
import { useRemembered } from "./store";

/** The chosen connection, else a sandbox, so that nothing starts with real money: the newest one, the tokens of the old ones expire. */
export const mainClient = (clients: ApiClient[], chosen: number | null) =>
  clients.find((c) => c.id === chosen) ?? clients.filter((c) => c.is_sandbox).sort((a, b) => b.id - a.id)[0] ?? clients[0];

/** The broker connections and the one in use. */
export function useClients() {
  const signedIn = useAuthStore((s) => s.isAuthenticated), chosen = useRemembered((s) => s.clientId);
  const { data: clients, error } = useQuery({
    queryKey: ["v2", "clients"], enabled: signedIn, staleTime: 60_000,
    queryFn: async () => (await v1<{ data: ApiClient[] }>("/api-clients")).data,
  });
  return { clients, error, client: clients && mainClient(clients, chosen) };
}

const NONE: string[] = [];

/** Everything the screens show, in one answer of the server. */
export function useApp() {
  const { client, clients, error: noClients } = useClients();
  const accounts = useRemembered((s) => (client && s.accounts[client.id]) || NONE);
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["v2", "overview", client?.id, accounts], enabled: !!client, staleTime: 30_000, retry: (times, e) => times < 1 && codeOf(e) !== "BROKER_TOKEN_REJECTED",
    queryFn: () => v2<Overview>(client!.id, "GET", "/overview", { params: { account_id: accounts } }),
  });
  return { data, error: noClients ?? error, isFetching, refetch, client, clients, accounts };
}

/** Sends a change and waits until everything on the screens is counted anew, whatever came of it. */
export function useChange<T = void, R = unknown>(send: (body: T) => Promise<R>) {
  const queries = useQueryClient();
  return useMutation({ mutationFn: send, onSettled: () => queries.invalidateQueries({ queryKey: ["v2"] }) });
}
