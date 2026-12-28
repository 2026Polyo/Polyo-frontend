import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_DECK } from "../mocks/gameData";
import {
  addToStash, addUnlockedBlock, baseLoadoutsEqual, loadStash, loadUnlockedBlocks,
  saveStash, saveUnlockedBlocks,
} from "../features/specialStash";
import type { PieceTemplate } from "../types";
import { AUTH_TOKEN_KEY } from "../api/auth";
import { loadDeck, saveDeck, type Deck } from "../api/deck";
import { specialFromId, syncBlockUnlocks } from "../features/blockUnlockSync";

export function useDeckBuilderState(userId: string) {
  const [token] = useState(() => localStorage.getItem(AUTH_TOKEN_KEY) ?? "");
  const [unlockSyncFailed, setUnlockSyncFailed] = useState(false);
  const [specialStash, setSpecialStash] = useState<PieceTemplate[]>(() => loadStash(userId));
  const [unlockedBlocks, setUnlockedBlocks] = useState<string[]>(() => loadUnlockedBlocks(userId));
  const [equipped, setEquipped] = useState<Deck | null>(null);
  const [deckLoadFailed, setDeckLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const saving = useRef(false);

  const availableBaseIds = useMemo(
    () => [...DEFAULT_DECK, ...unlockedBlocks],
    [unlockedBlocks],
  );

  useEffect(() => {
    saveStash(specialStash, userId);
  }, [specialStash, userId]);
  useEffect(() => {
    saveUnlockedBlocks(unlockedBlocks, userId);
  }, [unlockedBlocks, userId]);

  const deckLoaded = useRef(false);
  useEffect(() => {
    let active = true;
    let running = false;
    const current = () => active && !!token && localStorage.getItem(AUTH_TOKEN_KEY) === token;
    const sync = async () => {
      if (running || !current()) return;
      running = true;
      try {
        const owned = await syncBlockUnlocks({
          base: unlockedBlocks, special: specialStash.map((piece) => piece.id),
        }, token);
        if (!current()) return;
        setUnlockSyncFailed(false);
        // Hydrate once. Later unlock syncs must not replace a deck saved in this session.
        if (!deckLoaded.current) {
          try {
            const deck = await loadDeck(userId, token, owned);
            if (!current()) return;
            deckLoaded.current = true;
            setEquipped(deck);
            setDeckLoadFailed(false);
          } catch {
            if (!current()) return;
            setDeckLoadFailed(true);
          }
        }
        setUnlockedBlocks((current) => {
          const merged = [...new Set([...current, ...owned.base])];
          return baseLoadoutsEqual(current, merged) ? current : merged;
        });
        setSpecialStash((current) => {
          let merged = current;
          for (const id of owned.special) {
            const piece = specialFromId(id);
            if (piece) merged = addToStash(merged, piece);
          }
          return merged;
        });
      } catch {
        if (!current()) return;
        setUnlockSyncFailed(true);
        if (!deckLoaded.current) setDeckLoadFailed(true);
      } finally {
        running = false;
      }
    };
    void sync();
    const timer = window.setInterval(sync, 30000);
    window.addEventListener("online", sync);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("online", sync); };
  }, [userId, token, specialStash, unlockedBlocks, retry]);

  async function commitDeck(next: Deck) {
    if (saving.current || !equipped) throw new Error("덱을 저장할 수 없습니다.");
    saving.current = true;
    try {
      setEquipped(await saveDeck(token, next));
    } finally {
      saving.current = false;
    }
  }

  return {
    addSpecialToStash: (piece: PieceTemplate) => setSpecialStash(current => addToStash(current, piece)),
    availableBaseIds,
    baseLoadout: equipped?.deck ?? [],
    loadoutIds: equipped?.specials ?? [],
    commitDeck,
    deckReady: equipped !== null,
    deckLoadFailed,
    retryDeck: () => { setDeckLoadFailed(false); setRetry(count => count + 1); },
    specialStash,
    unlockedBlocks,
    unlockSyncFailed,
    unlockBaseBlock: (id: string) => setUnlockedBlocks(current => addUnlockedBlock(current, id)),
  };
}
