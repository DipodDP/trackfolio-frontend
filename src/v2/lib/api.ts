import { isAxiosError } from "axios";
import apiClient from "@/lib/api-client";

/** Everything below mirrors `GET /api/v2/api-clients/{id}/overview` of the backend. Shares are parts of one. */
export type Kind = "shares" | "funds" | "corp" | "gov" | "floaters" | "cash";
export type Side = "buy" | "sell";
export type OwnTarget = "weight" | "goal" | "stop";
export type SkipCode = "LOW_UPSIDE" | "QUALIFIED_ONLY" | "NOT_TRADED" | "NO_PRICE";

export interface Account { id: string; name: string; cash: number; holdings: Record<string, number> }
export interface Trade {
  figi: string; ticker: string; name: string; kind: Kind; side: Side; lots: number; lot: number; quantity: number; price: number; amount: number;
  weight_now: number; weight_after: number; cause: "channel" | "own"; comment: string | null; message_id: number | null; target_price: number | null; crisis: number;
}
export interface Position {
  figi: string; ticker: string; name: string; kind: Kind; quantity: number; price: number; cost: number; value: number; weight: number;
  profit: number; profit_share: number; unrealized: number; realized: number;
  target: number | null; goal: number; stop: number; target_progress: number; target_price: number | null; own: OwnTarget[];
}
export interface ChannelPaper {
  figi: string | null; ticker: string | null; name: string; status: "open" | "closed"; weight: number | null; target_price: number | null; comment: string; message_id: number;
}
export interface Answered { figi: string; ticker: string; name: string; answer: "later" | "declined"; until: string | null; answered_at: string }
/** The backend sends the numbers of the risk parts as strings. */
export interface RiskPart {
  total_amount: string; proportion_in_portfolio: string;
  components: Partial<Record<"shares" | "etf" | "corp_bonds" | "gov_bonds", string>>; component_proportions: Partial<Record<"shares" | "etf" | "corp_bonds" | "gov_bonds", string>>;
}
export interface Structure { current_low_risk: RiskPart; current_high_risk: RiskPart; plan_low_risk: RiskPart | null; plan_high_risk: RiskPart | null }
export type ChannelProblem = "login" | "chat" | "telegram" | "model";
/** How the server's last reading of the channel went. */
export interface ChannelCheck { checked_at: string; problem: ChannelProblem | null; history_read_to?: string | null }
export interface Overview {
  trading: "sandbox" | "off"; accounts: Account[]; total: number; cash: number; positions: Position[]; structure: Structure;
  plan: {
    trades: Trade[]; skipped: { figi: string; ticker: string; name: string; code: SkipCode }[]; wanted: Record<string, number>;
    short: number; targets_total: number; fee: number; crisis: { now: number; after: number }; shock: { now: number; after: number };
  };
  channel: { updated_at: string; last_message_id: number | null; notes: string; papers: ChannelPaper[] } | null;
  /** Null until the server reads the channel itself; older servers leave it out. */
  channel_check?: ChannelCheck | null;
  answered: Answered[];
}
export interface HistoryItem { id: string; at: string; type: string; figi: string | null; name: string | null; quantity: number; payment: number; currency: string }
export interface Prices { dates: string[]; prices: number[] }

const V2 = (apiClient.defaults.baseURL ?? "").replace(/\/v1\/?$/, "/v2");

/** A request to API v2 for one broker connection. The login and its renewal are those of the current version. */
export async function v2<T>(clientId: number, method: "GET" | "PUT" | "PATCH" | "POST" | "DELETE", path: string, { data, params }: { data?: unknown; params?: object } = {}): Promise<T> {
  // The first look asks the broker about every paper of the channel, later ones find them remembered
  const response = await apiClient.request<T>({ baseURL: V2, url: `/api-clients/${clientId}${path}`, method, data, params, paramsSerializer: { indexes: null }, timeout: 90_000 });
  return response.data;
}

/** An answer of API v1. The server lets the browser keep it for a minute, which would show the data from before a change or of the last user. */
export async function v1<T>(url: string): Promise<T> {
  return (await apiClient.get<T>(url, { params: { _: Date.now() } })).data;
}

/** What went wrong, in words that say what to do. `own` covers the statuses that mean something special for this request. */
export function trouble(error: unknown, own: Partial<Record<number, string>> = {}): string {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === undefined) return "Нет связи с сервером. Попробуй ещё раз";
  if (own[status]) return own[status];
  if (status === 502 || status === 504) return "Брокер не отвечает. Попробуй позже";
  if (status === 429) return "Слишком много запросов. Подожди минуту";
  const trace = (error as { response?: { data?: { trace_id?: string } } }).response?.data?.trace_id;
  return `Не получилось${trace ? `, код для поиска ${trace}` : ""}`;
}
