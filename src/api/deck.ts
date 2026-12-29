import { AUTH_TOKEN_KEY } from "./auth";
import { requestWithToken } from "./scores";
import { DEFAULT_DECK } from "../mocks/gameData";
import { specialFromId, type BlockUnlocks } from "../features/blockUnlockSync";
import {
  baseLoadoutsEqual, clearLegacyLoadout, legacyLoadout, MAX_BASE_DECK, MAX_LOADOUT,
  normalizeBaseLoadout, normalizeSpecialLoadout,
} from "../features/specialStash";

export interface Deck {
  deck: string[];
  specials: string[];
}

function checkSession(token: string) {
  if (!token || token !== localStorage.getItem(AUTH_TOKEN_KEY)) throw new Error("로그인이 변경되었습니다.");
}

async function requestDeck(token: string, value?: Deck, initializeOnly = false) {
  checkSession(token);
  const result = await requestWithToken<Deck>(
    "/api/v1/deck" + (initializeOnly ? "?initializeOnly=true" : ""),
    value ? { method: "PUT", body: JSON.stringify(value) } : { method: "GET", cache: "no-store" },
    "덱을 동기화하지 못했습니다.",
  );
  checkSession(token);
  const { deck, specials } = result;
  if (!Array.isArray(deck) || !Array.isArray(specials)) {
    throw new Error("서버 덱 정보가 올바르지 않습니다.");
  }
  if (!value && !deck.length && !specials.length) return result;
  if (deck.length !== MAX_BASE_DECK || !baseLoadoutsEqual(normalizeBaseLoadout(deck), deck) ||
      specials.length > MAX_LOADOUT || new Set(specials).size !== specials.length ||
      !specials.every(id => typeof id === "string" && specialFromId(id))) {
    throw new Error("서버 덱 정보가 올바르지 않습니다.");
  }
  return result;
}

export async function saveDeck(token: string, value: Deck) {
  const saved = await requestDeck(token, value);
  if (!baseLoadoutsEqual(saved.deck, value.deck) || !baseLoadoutsEqual(saved.specials, value.specials)) {
    throw new Error("저장된 덱을 확인할 수 없습니다.");
  }
  return saved;
}

export async function loadDeck(userId: string, token: string, owned: BlockUnlocks): Promise<Deck> {
  let result = await requestDeck(token);
  if (!result.deck.length) {
    const legacy = legacyLoadout(userId);
    if (!legacy) return { deck: DEFAULT_DECK.slice(0, MAX_BASE_DECK), specials: [] };
    const stash = owned.special.flatMap(id => specialFromId(id) ?? []);
    result = await requestDeck(token, {
      deck: normalizeBaseLoadout(legacy.deck, [...DEFAULT_DECK, ...owned.base]),
      specials: normalizeSpecialLoadout(legacy.specials, stash),
    }, true);
  }
  // Another device may have unlocked and equipped a new piece between sync and GET.
  if (!result.deck.every(id => DEFAULT_DECK.includes(id) || owned.base.includes(id)) ||
      !result.specials.every(id => owned.special.includes(id))) {
    throw new Error("블록 해금 정보를 다시 확인해 주세요.");
  }
  clearLegacyLoadout(userId);
  return result;
}
