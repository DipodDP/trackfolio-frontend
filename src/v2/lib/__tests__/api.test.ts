import { AxiosError, type AxiosResponse } from "axios";
import type { ApiClient } from "@/types/api";
import { trouble } from "../api";
import { mainClient } from "../app";

const refusal = (status: number, data: object = {}) => new AxiosError("", "", undefined, undefined, { status, data } as AxiosResponse);

it("says what the broker's refusal means", () => {
  expect(trouble(refusal(424, { code: "BROKER_TOKEN_REJECTED" }))).toBe("Брокер не принял токен. Выбери другое подключение или добавь новый токен в настройках");
  expect([trouble(refusal(424, { code: "BROKER_TIMEOUT" })), trouble(refusal(504))]).toEqual(Array(2).fill("Брокер не отвечает. Попробуй позже"));
  expect(trouble(refusal(409, { code: "PRICE_MOVED" }), { PRICE_MOVED: "Цена ушла", 409: "План изменился" })).toBe("Цена ушла");
  expect(trouble(refusal(409, { code: "CONFLICT" }), { PRICE_MOVED: "Цена ушла", 409: "План изменился" })).toBe("План изменился");
  expect(trouble(new AxiosError("Network Error"))).toBe("Нет связи с сервером. Попробуй ещё раз");
});

it("opens the chosen connection, else the newest sandbox: the old ones expire", () => {
  const all = [{ id: 6, is_sandbox: true }, { id: 8, is_sandbox: false }, { id: 11, is_sandbox: true }] as ApiClient[];
  expect([mainClient(all, 8), mainClient(all, 99), mainClient(all, null)].map((c) => c?.id)).toEqual([8, 11, 11]);
  expect(mainClient(all.slice(1, 2), null)?.id).toBe(8);
  expect(mainClient([], null)).toBeUndefined();
});
