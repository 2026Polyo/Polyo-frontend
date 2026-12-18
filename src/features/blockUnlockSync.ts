import { AUTH_TOKEN_KEY, notifyAuthExpired } from "../api/auth";
import { getPieceTemplate, LOCKABLE_BLOCK_IDS } from "../mocks/gameData";
import type { PieceTemplate, SpecialType } from "../types";

export interface BlockUnlocks { base: string[]; special: string[] }

const SPECIAL_TYPES = new Set<SpecialType>(["ghost", "line", "echo", "golden", "bomb", "fill", "boost"]);
const BASE_IDS = new Set(LOCKABLE_BLOCK_IDS);

export function specialFromId(id: string): PieceTemplate | undefined {
  const separator = id.indexOf("-");
  const special = id.slice(0, separator) as SpecialType;
  if (separator < 0 || !SPECIAL_TYPES.has(special)) return undefined;
  const base = getPieceTemplate(id.slice(separator + 1));
  if (!base || `${special}-${base.id}` !== id) return undefined;
  return { id, special, color: special, cells: base.cells.map(([row, col]) => [row, col]),
    ...(special === "ghost" ? { baseId: base.id } : {}) };
}

export function normalizeUnlocks(value: BlockUnlocks): BlockUnlocks {
  return {
    base: [...new Set(value.base.filter((id) => BASE_IDS.has(id)))],
    special: [...new Set(value.special.filter((id) => !!specialFromId(id)))],
  };
}

export async function syncBlockUnlocks(unlocks: BlockUnlocks, token: string): Promise<BlockUnlocks> {
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL ?? ""}/api/v1/block-unlocks`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(normalizeUnlocks(unlocks)),
  });
  if (response.status === 401 && localStorage.getItem(AUTH_TOKEN_KEY) === token) notifyAuthExpired();
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success || !Array.isArray(body.data?.base) || !Array.isArray(body.data?.special)) {
    throw new Error("블록 해금 정보를 동기화하지 못했습니다.");
  }
  return normalizeUnlocks({
    base: body.data.base.filter((id: unknown): id is string => typeof id === "string"),
    special: body.data.special.filter((id: unknown): id is string => typeof id === "string"),
  });
}
