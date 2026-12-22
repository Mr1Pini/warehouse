import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryKey } from "@tanstack/react-query";
import { STOCK_DEPENDENT_KEYS } from "./queryKeys";

export function useRefreshingMutation<TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  keysToRefresh: readonly QueryKey[] = STOCK_DEPENDENT_KEYS,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(keysToRefresh.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}
