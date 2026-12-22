export const ALL_OPTION = "ALL";

export type WithAll<T extends string> = T | typeof ALL_OPTION;

export interface LabelOption<T extends string> {
  value: T;
  label: string;
}

export interface LabelOptionsSettings {
  all: string;
}

export function labelOptions<T extends string>(labels: Record<T, string>): LabelOption<T>[];
export function labelOptions<T extends string>(labels: Record<T, string>, settings: LabelOptionsSettings): LabelOption<WithAll<T>>[];
export function labelOptions<T extends string>(labels: Record<T, string>, settings?: LabelOptionsSettings): LabelOption<WithAll<T>>[] {
  const keys: T[] = Object.keys(labels).filter((key): key is T => key in labels);
  const options = keys.map((value) => ({ value, label: labels[value] }));
  return settings ? [{ value: ALL_OPTION, label: settings.all }, ...options] : options;
}

export function withoutAll<T extends string>(value: WithAll<T>): T | undefined {
  return value === ALL_OPTION ? undefined : value;
}
