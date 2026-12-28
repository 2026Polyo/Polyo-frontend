export interface ReportedError {
  message: string;
  repeats: number;
}

export function reportError(
  previous: ReportedError | null | undefined,
  message: string,
): ReportedError {
  return {
    message,
    repeats: previous?.message === message ? previous.repeats + 1 : 0,
  };
}
