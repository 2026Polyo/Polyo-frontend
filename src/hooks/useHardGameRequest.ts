import { useRef, useState } from "react";
import { ApiRequestError, CreditApiError } from "../api";
import { reportError, type ReportedError } from "../utils/reportedError";

export interface HardGameRequest {
  pending: boolean;
  placingId?: string;
  error?: ReportedError;
  retry?: () => void;
}

// 서버가 알려 준 이유를 그대로 보여 줄 실패(덱 검증 등). 연결·서버 오류는 호출한 쪽 문구를 쓴다.
function errorMessageOf(error: unknown, fallback: string): string {
  if (error instanceof CreditApiError && error.code === "CREDIT_INVALID_GAME_MOVE")
    return "그 위치에는 블록을 놓을 수 없습니다.";
  if (error instanceof ApiRequestError && !error.retryable && error.code)
    return error.message;
  return fallback;
}

function isRetryable(error: unknown): boolean {
  return (
    (error instanceof CreditApiError || error instanceof ApiRequestError) &&
    error.retryable
  );
}

/** 게임 시작·하드모드 배치처럼 한 번에 하나만 보내야 하는 서버 요청의 진행 상태. */
export function useHardGameRequest() {
  const [state, setState] = useState<HardGameRequest>({ pending: false });
  const pending = useRef(false);
  const generation = useRef(0);

  function reset() {
    ++generation.current;
    pending.current = false;
    setState({ pending: false });
  }

  function run<T>(
    action: () => Promise<T>,
    apply: (value: T) => void,
    message: string,
    placingId?: string,
  ) {
    if (pending.current) return;
    pending.current = true;
    const current = generation.current;
    setState((current) => ({ ...current, pending: true, placingId }));
    void action()
      .then((game) => {
        if (current !== generation.current) return;
        apply(game);
        setState({ pending: false });
      })
      .catch((error) => {
        if (current !== generation.current) return;
        const errorMessage = errorMessageOf(error, message);
        setState((previous) => ({
          pending: false,
          error: reportError(previous.error, errorMessage),
          retry: isRetryable(error)
            ? () => run(action, apply, message, placingId)
            : undefined,
        }));
      })
      .finally(() => {
        if (current === generation.current) pending.current = false;
      });
  }

  return { state, pending, run, reset };
}
