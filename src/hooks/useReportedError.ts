import { useCallback, useState } from "react";
import { reportError, type ReportedError } from "../utils/reportedError";

export function useReportedError() {
  const [error, setError] = useState<ReportedError | null>(null);
  const report = useCallback((message: string | null) => {
    setError((previous) => message ? reportError(previous, message) : null);
  }, []);

  return [error, report] as const;
}
