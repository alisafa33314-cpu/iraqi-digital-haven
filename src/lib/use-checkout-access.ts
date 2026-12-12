import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { cloud } from "./cloud-client";
import { useSession } from "./auth";
import { useMyOrderIds } from "./cart";
import { checkBlocked } from "./blocked.functions";
import type { CheckoutAccess } from "./checkout-access";

/** Check only contacts belonging to the signed-in user or key-proven guest orders. */
export function useCheckoutAccess() {
  const ready = useSession((s) => s.ready);
  const uid = useSession((s) => s.user?.id ?? null);
  const ids = useMyOrderIds((s) => s.ids).slice(0, 100);
  const tokens = useMyOrderIds((s) => s.tokens);
  const checkNetwork = useServerFn(checkBlocked);
  const query = useQuery({
    queryKey: ["checkout-access", uid, ids, ids.map((id) => tokens[id] ?? "")],
    enabled: ready,
    staleTime: 0,
    retry: 1,
    queryFn: async () => {
      const network = await checkNetwork();
      const { data, error } = await cloud.rpc("my_checkout_blocked", {
        _ids: ids, _tokens: ids.map((id) => tokens[id] ?? ""), _ip: network.ip ?? "",
      });
      if (error) throw error;
      return { blocked: network.blocked === true || data === true, ip: network.ip };
    },
  });
  const state: CheckoutAccess = !ready || query.isPending || query.isFetching ? "checking"
    : query.isError ? "error" : query.data?.blocked ? "blocked" : "allowed";
  return { state, refresh: query.refetch };
}