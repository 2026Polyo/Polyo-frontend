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

export function useDeckBuilderState() {
  const [specialStash, setSpecialStash] = useState<PieceTemplate[]>(loadStash);
  const [loadoutIds, setLoadoutIds] = useState<string[]>(() =>
    normalizeSpecialLoadout(loadLoadout(), loadStash()),
  );
  const [baseLoadout, setBaseLoadout] = useState<string[]>(loadBaseLoadout);
  const [unlockedBlocks, setUnlockedBlocks] =
    useState<string[]>(loadUnlockedBlocks);

  const availableBaseIds = useMemo(
    () => [...DEFAULT_DECK, ...unlockedBlocks],
    [unlockedBlocks],
  );

  useEffect(() => {
    saveStash(specialStash);
  }, [specialStash]);
  useEffect(() => {
    saveLoadout(loadoutIds);
  }, [loadoutIds]);
  useEffect(() => {
    saveBaseLoadout(baseLoadout);
  }, [baseLoadout]);
  useEffect(() => {
    saveUnlockedBlocks(unlockedBlocks);
  }, [unlockedBlocks]);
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
    unlockBaseBlock,
  };
}
