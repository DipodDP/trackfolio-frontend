import { create } from "zustand";
import { persist } from "zustand/middleware";

/** What this browser remembers for the new version. It is apart from the current version, so choosing the sandbox here changes nothing there. */
interface Remembered {
  clientId: number | null;
  /** By broker connection: accounts to count (none means all of them) and the account of the last trade. */
  accounts: Record<number, string[]>; lastAccount: Record<number, string>;
  /** The trade to ask about first: the one the user has just pressed or returned to. */
  pick: string | null;
  set: (change: Partial<Pick<Remembered, "clientId" | "pick">>) => void;
  setAccounts: (clientId: number, ids: string[]) => void;
  setLastAccount: (clientId: number, id: string) => void;
}

export const useRemembered = create<Remembered>()(
  persist(
    (set) => ({
      clientId: null, accounts: {}, lastAccount: {}, pick: null,
      set: (change) => set(change),
      setAccounts: (clientId, ids) => set((s) => ({ accounts: { ...s.accounts, [clientId]: ids } })),
      setLastAccount: (clientId, id) => set((s) => ({ lastAccount: { ...s.lastAccount, [clientId]: id } })),
    }),
    { name: "trackfolio-v2", partialize: ({ clientId, accounts, lastAccount }) => ({ clientId, accounts, lastAccount }) },
  ),
);
