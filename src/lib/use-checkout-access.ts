import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { cloud } from "./cloud-client";
import { useSession } from "./auth";
import { useMyOrderIds } from "./cart";
import { checkBlocked } from "./blocked.functions";
import { CHECKOUT_ACCESS_STALE_MS, type CheckoutAccess } from "./checkout-access";

/** Check only contacts belonging to the signed-in user or key-proven guest orders. */
export function useCheckoutAccess() {
  const ready = useSession((s) => s.ready);
  const uid = useSession((s) => s.user?.id ?? null);
  const ids = useMyOrderIds((s) => s.ids).slice(0, 100);
  const tokens = useMyOrderIds((s) => s.tokens);
  const checkNetwork = useServerFn(checkBlocked);
  const queryClient = useQueryClient();
  const options = {
    queryKey: ["checkout-access", uid, ids, ids.map((id) => tokens[id] ?? "")],
    enabled: ready,
    staleTime: CHECKOUT_ACCESS_STALE_MS,
    retry: 1,
    queryFn: async () => {
      // The server checks the real network IP; the browser checks account and
      // key-proven order contacts independently, so neither must wait on the other.
      const [network, { data, error }] = await Promise.all([
        checkNetwork(),
        cloud.rpc("my_checkout_blocked", {
          _ids: ids, _tokens: ids.map((id) => tokens[id] ?? ""), _ip: "",
        }),
      ]);
      if (error) throw error;
      return { blocked: network.blocked === true || data === true, ip: network.ip };
    },
  };
  const query = useQuery(options);
  // Keep the existing form mounted during a recheck to preserve scroll and inputs.
  // A failed or blocked result still removes access, and submission awaits refresh.
  const state: CheckoutAccess = !ready || query.isPending ? "checking"
    : query.isError ? "error" : query.data?.blocked ? "blocked" : "allowed";
  return { state, refresh: query.refetch, verify: () => queryClient.fetchQuery(options) };
}