import { QueryClient } from "@tanstack/react-query";
import { getErrorStatus } from "../shared/api/http";

const STALE_TIME_MS = 30_000;
const MAX_RETRIES = 2;
const NOT_RETRIED_STATUSES = new Set([400, 401, 403, 404, 409]);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_TIME_MS,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const status = getErrorStatus(error);
        return !(status && NOT_RETRIED_STATUSES.has(status)) && failureCount < MAX_RETRIES;
      },
    },
  },
});
