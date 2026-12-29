import { DEFAULT_DECK, LOCKABLE_BLOCK_IDS, normalizePieceId } from "../mocks/gameData";
import { isValidSpecialPiece } from "../mocks/specials";
import type { PieceTemplate } from "../types";

// Special blocks earned across games are kept here so up to MAX_LOADOUT can be carried into
// the next game (chosen from the start-screen deck), alongside a customizable base deck.
const STASH_KEY = "block-blast-special-stash";
const LOADOUT_KEY = "block-blast-special-loadout";
const BASE_LOADOUT_KEY = "block-blast-base-loadout";
const UNLOCKED_KEY = "block-blast-unlocked-blocks";

export const MAX_LOADOUT = 2;
export const MAX_BASE_DECK = 10;

// Any catalog id is a valid base-deck entry; locked ones are filtered out at game start.
const ALL_BASE_IDS = new Set([...DEFAULT_DECK, ...LOCKABLE_BLOCK_IDS]);
const LOCKABLE_SET = new Set(LOCKABLE_BLOCK_IDS);

function arraysEqual(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function normalizeBaseLoadout(
  ids: string[],
  availableIds: string[] = [...DEFAULT_DECK, ...LOCKABLE_BLOCK_IDS]
): string[] {
  const available = new Set(availableIds);
  const selected = [
    ...new Set(
      ids
        .map((id) => normalizePieceId(id))
        .filter((id): id is string => typeof id === "string" && available.has(id))
    )
  ].slice(0, MAX_BASE_DECK);
  const fallback = DEFAULT_DECK.filter((id) => available.has(id) && !selected.includes(id));
  return [...selected, ...fallback].slice(0, MAX_BASE_DECK);
}

export function baseLoadoutsEqual(left: string[], right: string[]): boolean {
  return arraysEqual(left, right);
}

const accountKey = (key: string, userId?: string) => userId ? `${key}:user:${userId}` : key;

export function loadStash(userId?: string): PieceTemplate[] {
  try {
    const raw = localStorage.getItem(accountKey(STASH_KEY, userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed.filter(isValidSpecialPiece) as PieceTemplate[]) : [];
  } catch {
    return [];
  }
}

export function saveStash(stash: PieceTemplate[], userId?: string): void {
  try {
    localStorage.setItem(accountKey(STASH_KEY, userId), JSON.stringify(stash));
  } catch {
    // ignore quota / serialization errors
  }
}

// Unlocked blocks are permanent and de-duplicated by id (type + shape).
export function addToStash(stash: PieceTemplate[], piece: PieceTemplate): PieceTemplate[] {
  if (stash.some((entry) => entry.id === piece.id)) return stash;
  return [...stash, piece];
}

function loadLoadout(userId: string): string[] {
  try {
    const raw = localStorage.getItem(accountKey(LOADOUT_KEY, userId));
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return (parsed.filter((id) => typeof id === "string") as string[]).slice(0, MAX_LOADOUT);
  } catch {
    return [];
  }
}

export function normalizeSpecialLoadout(ids: string[], stash: PieceTemplate[]): string[] {
  const available = new Set(stash.map((piece) => piece.id));
  return [...new Set(ids.filter((id) => available.has(id)))].slice(0, MAX_LOADOUT);
}

// Resolve selected loadout ids into the matching stash templates (preserving duplicates/order).
export function getLoadoutPieces(stash: PieceTemplate[], loadoutIds: string[]): PieceTemplate[] {
  return loadoutIds
    .map((id) => stash.find((piece) => piece.id === id))
    .filter((piece): piece is PieceTemplate => piece !== undefined);
}

function loadBaseLoadout(userId: string): string[] {
  try {
    const raw = localStorage.getItem(accountKey(BASE_LOADOUT_KEY, userId));
    if (!raw) return normalizeBaseLoadout([]);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return normalizeBaseLoadout([]);
    const ids = parsed
      .map((id) => (typeof id === "string" ? normalizePieceId(id) : undefined))
      .filter((id): id is string => typeof id === "string" && ALL_BASE_IDS.has(id));
    return normalizeBaseLoadout(ids);
  } catch {
    return normalizeBaseLoadout([]);
  }
}

// Read only the signed-in account's pre-server deck. Never import unscoped browser data.
export function legacyLoadout(userId: string) {
  if (localStorage.getItem(accountKey(BASE_LOADOUT_KEY, userId)) === null &&
      localStorage.getItem(accountKey(LOADOUT_KEY, userId)) === null) return null;
  return { deck: loadBaseLoadout(userId), specials: loadLoadout(userId) };
}

export function clearLegacyLoadout(userId: string) {
  try {
    localStorage.removeItem(accountKey(BASE_LOADOUT_KEY, userId));
    localStorage.removeItem(accountKey(LOADOUT_KEY, userId));
  } catch {
    // A confirmed server deck always takes precedence on the next visit.
  }
}

// Non-tetromino base shapes the player has unlocked through play.
export function loadUnlockedBlocks(userId?: string): string[] {
  try {
    const raw = localStorage.getItem(accountKey(UNLOCKED_KEY, userId));
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return [
      ...new Set(
        parsed
          .map((id) => (typeof id === "string" ? normalizePieceId(id) : undefined))
          .filter((id): id is string => typeof id === "string" && LOCKABLE_SET.has(id))
      )
    ];
  } catch {
    return [];
  }
}

export function saveUnlockedBlocks(ids: string[], userId?: string): void {
  try {
    localStorage.setItem(accountKey(UNLOCKED_KEY, userId), JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function addUnlockedBlock(unlocked: string[], id: string): string[] {
  const normalized = normalizePieceId(id);
  if (!normalized || !LOCKABLE_SET.has(normalized)) return unlocked;
  return unlocked.includes(normalized) ? unlocked : [...unlocked, normalized];
}
