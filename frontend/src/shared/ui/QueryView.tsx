import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { getErrorMessage } from "../api/http";
import { StateMessage } from "./StateMessage";

export interface QueryViewProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}

export function QueryView<T>({ query, children }: QueryViewProps<T>) {
  if (query.isPending) {
    return <StateMessage kind="loading" />;
  }
  if (query.isError) {
    return (
      <StateMessage kind="error" onRetry={() => void query.refetch()}>
        {getErrorMessage(query.error)}
      </StateMessage>
    );
  }
  return <>{children(query.data)}</>;
}
