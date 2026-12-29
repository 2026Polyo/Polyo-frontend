import { AUTH_TOKEN_KEY, notifyAuthExpired } from "./auth";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
}

export interface SavedScore {
  gameMode: "normal" | "hard";
  bestScore: number;
}

export interface BestScores {
  normalBestScore: number;
  hardBestScore: number;
}

/** 로그인한 사용자 API의 실패. 화면에는 message를 보여 주고, retryable이면 다시 시도할 수 있다. */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly code: string | null,
    public readonly status: number,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function requestWithToken<T>(
  path: string,
  init: RequestInit,
  fallbackMessage = "점수를 처리할 수 없습니다.",
): Promise<T> {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (!token) throw new Error("로그인이 필요합니다.");
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...init.headers,
      },
    });
  } catch {
    throw new ApiRequestError("서버에 연결할 수 없습니다.", null, 0, true);
  }
  if (response.status === 401 && localStorage.getItem(AUTH_TOKEN_KEY) === token) notifyAuthExpired();
  const result = (await response
    .json()
    .catch(() => null)) as ApiResponse<T> | null;
  if (!response.ok || !result?.success || !result.data) {
    throw new ApiRequestError(
      result?.error?.message ?? fallbackMessage,
      result?.error?.code ?? null,
      response.status,
      response.status >= 500,
    );
  }
  return result.data;
}

export function getMyBestScores() {
  return requestWithToken<BestScores>("/api/v1/scores/me", { method: "GET" });
}

// Mobile browsers on an HTTP LAN can use getRandomValues but not randomUUID.
export function completionId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, (byte, index) =>
    ([4, 6, 8, 10].includes(index) ? "-" : "") + byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function saveGameScore(
  gameMode: SavedScore["gameMode"],
  score: number,
  completionId?: string,
): Promise<SavedScore> {
  return requestWithToken<SavedScore>("/api/v1/scores", {
    method: "POST",
    body: JSON.stringify({ gameMode, score, completionId }),
  });
}
