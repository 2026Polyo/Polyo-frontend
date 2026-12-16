import { notifyAuthExpired } from "./auth";

export type RankingType = "normal" | "hard" | "trophy";

export interface RankingEntry {
  rank: number;
  userId: string;
  nickname: string;
  score: number;
}

interface RankingResponse {
  type: RankingType;
  rankings: RankingEntry[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  myRanking: RankingEntry | null;
}

interface LegacyRankingResponse {
  type: RankingType;
  rankings: RankingEntry[];
  page?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
  myRanking?: RankingEntry | null;
}

interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";
const AUTH_TOKEN_KEY = "polyo.accessToken";
const RANKING_PAGE_SIZE = 10;

export async function fetchRanking(
  type: RankingType,
  page = 0,
  currentUserId = "",
): Promise<RankingResponse> {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/rankings?type=${type}&page=${page}&size=${RANKING_PAGE_SIZE}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch {
    throw new Error("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
  }
  if (response.status === 401) notifyAuthExpired();

  const result = (await response
    .json()
    .catch(() => null)) as ApiResponse<LegacyRankingResponse> | null;
  if (!response.ok || !result?.success || !result.data) {
    throw new Error(result?.error?.message ?? "랭킹을 불러오지 못했습니다.");
  }
  const data = result.data;
  if (typeof data.totalPages === "number" && typeof data.page === "number" &&
      typeof data.size === "number" && typeof data.totalElements === "number") {
    return { ...data, page: data.page, size: data.size, totalElements: data.totalElements,
      totalPages: data.totalPages, myRanking: data.myRanking ?? null };
  }
  // Older servers return the entire ranking without pagination metadata.
  const size = RANKING_PAGE_SIZE;
  return {
    type: data.type,
    rankings: data.rankings.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: data.rankings.length,
    totalPages: Math.ceil(data.rankings.length / size),
    myRanking: data.rankings.find((entry) => entry.userId === currentUserId) ?? null,
  };
}
