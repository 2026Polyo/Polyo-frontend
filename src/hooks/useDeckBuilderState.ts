import { useEffect, useMemo, useState } from "react";
import { DEFAULT_DECK } from "../mocks/gameData";
import { shuffle } from "../utils/shuffle";
import {
  addToStash,
  addUnlockedBlock,
  loadBaseLoadout,
  loadLoadout,
  loadStash,
  loadUnlockedBlocks,
  MAX_BASE_DECK,
  MAX_LOADOUT,
  baseLoadoutsEqual,
  normalizeBaseLoadout,
  normalizeSpecialLoadout,
  saveBaseLoadout,
  saveLoadout,
  saveStash,
  saveUnlockedBlocks,
} from "../features/specialStash";
import type { PieceTemplate } from "../types";
import { AUTH_TOKEN_KEY } from "../api/auth";
import { specialFromId, syncBlockUnlocks } from "../features/blockUnlockSync";

export function useDeckBuilderState(userId?: string) {
  const [unlockSyncFailed, setUnlockSyncFailed] = useState(false);
  const [specialStash, setSpecialStash] = useState<PieceTemplate[]>(() => loadStash(userId));
  const [loadoutIds, setLoadoutIds] = useState<string[]>(() =>
    normalizeSpecialLoadout(loadLoadout(userId), loadStash(userId)),
  );
  const [baseLoadout, setBaseLoadout] = useState<string[]>(() => loadBaseLoadout(userId));
  const [unlockedBlocks, setUnlockedBlocks] =
    useState<string[]>(() => loadUnlockedBlocks(userId));

  const availableBaseIds = useMemo(
    () => [...DEFAULT_DECK, ...unlockedBlocks],
    [unlockedBlocks],
  );

  useEffect(() => {
    saveStash(specialStash, userId);
  }, [specialStash, userId]);
  useEffect(() => {
    saveLoadout(loadoutIds, userId);
  }, [loadoutIds, userId]);
  useEffect(() => {
    saveBaseLoadout(baseLoadout, userId);
  }, [baseLoadout, userId]);
  useEffect(() => {
    saveUnlockedBlocks(unlockedBlocks, userId);
  }, [unlockedBlocks, userId]);
  useEffect(() => {
    if (!userId) return;
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return;
    let active = true;
    let running = false;
    const sync = async () => {
      if (!active || running || localStorage.getItem(AUTH_TOKEN_KEY) !== token) return;
      running = true;
      try {
        const result = await syncBlockUnlocks({ base: unlockedBlocks, special: specialStash.map((piece) => piece.id) }, token);
        if (!active || localStorage.getItem(AUTH_TOKEN_KEY) !== token) return;
        setUnlockSyncFailed(false);
        setUnlockedBlocks((current) => {
          const merged = [...new Set([...current, ...result.base])];
          return baseLoadoutsEqual(current, merged) ? current : merged;
        });
        setSpecialStash((current) => {
          let merged = current;
          for (const id of result.special) {
            const piece = specialFromId(id);
            if (piece) merged = addToStash(merged, piece);
          }
          return merged;
        });
      } catch {
        // Account-scoped local unlocks remain available and are retried later.
        if (active) setUnlockSyncFailed(true);
      } finally {
        running = false;
      }
    };
    void sync();
    const timer = window.setInterval(sync, 30000);
    window.addEventListener("online", sync);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("online", sync); };
  }, [userId, specialStash, unlockedBlocks]);
  useEffect(() => {
    setBaseLoadout((current) => {
      const normalized = normalizeBaseLoadout(current, availableBaseIds);
      return baseLoadoutsEqual(current, normalized) ? current : normalized;
    });
  }, [availableBaseIds]);
  useEffect(() => {
    setLoadoutIds((current) => {
      const normalized = normalizeSpecialLoadout(current, specialStash);
      return baseLoadoutsEqual(current, normalized) ? current : normalized;
    });
  }, [specialStash]);

  function addSpecialToDeck(id: string) {
    setLoadoutIds((current) => {
      const valid = normalizeSpecialLoadout(current, specialStash);
      if (!specialStash.some((piece) => piece.id === id) || valid.includes(id) || valid.length >= MAX_LOADOUT) {
        return baseLoadoutsEqual(current, valid) ? current : valid;
      }
      return [...valid, id];
    });
  }

  function removeSpecialFromDeck(id: string) {
    setLoadoutIds((current) => current.filter((entry) => entry !== id));
  }

  function addBaseBlock(id: string) {
    const available = new Set(availableBaseIds);
    setBaseLoadout((current) => {
      if (current.includes(id)) return current;
      const count = current.filter((entry) => available.has(entry)).length;
      return count >= MAX_BASE_DECK ? current : [...current, id];
    });
  }

  function removeBaseBlock(id: string) {
    setBaseLoadout((current) => current.filter((entry) => entry !== id));
  }

  function addSpecialToStash(piece: PieceTemplate) {
    setSpecialStash((current) => addToStash(current, piece));
  }

  function unlockBaseBlock(id: string) {
    setUnlockedBlocks((current) => addUnlockedBlock(current, id));
  }

  function randomizeDeck() {
    setBaseLoadout(shuffle(availableBaseIds).slice(0, MAX_BASE_DECK));
    setLoadoutIds(
      shuffle(specialStash.map((piece) => piece.id)).slice(0, MAX_LOADOUT),
    );
  }

  return {
    addBaseBlock,
    addSpecialToDeck,
    addSpecialToStash,
    availableBaseIds,
    baseLoadout,
    loadoutIds,
    randomizeDeck,
    removeBaseBlock,
    removeSpecialFromDeck,
    specialStash,
    unlockedBlocks,
    unlockSyncFailed,
    unlockBaseBlock,
  };
}
