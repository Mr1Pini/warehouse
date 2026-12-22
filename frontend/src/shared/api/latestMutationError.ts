export interface MutationOutcome {
  error: unknown;
  submittedAt: number;
}

export function latestMutationError(...mutations: MutationOutcome[]): unknown {
  const failed = mutations.filter((mutation) => mutation.error);
  failed.sort((first, second) => second.submittedAt - first.submittedAt);
  return failed[0]?.error ?? null;
}
