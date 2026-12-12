import { useQuery } from "@tanstack/react-query";
import { cloud } from "./cloud-client";
import type { Wallet } from "./wallet";

export const walletKey = (userId: string | null | undefined) => ["wallet", userId ?? null];

/** The signed-in customer's own balance, active top-ups and latest movements. */
export function useWallet(userId: string | null | undefined) {
  return useQuery({
    queryKey: walletKey(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await cloud.rpc("my_wallet");
      if (error) throw error;
      return data as unknown as Wallet;
    },
    staleTime: 10_000,
    retry: 1,
  });
}
