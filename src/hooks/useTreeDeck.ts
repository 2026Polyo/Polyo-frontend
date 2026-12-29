import { useEffect, useState } from "react";
import { branchCount, branchPosition } from "../components/ChristmasTree";
import type { Point } from "../features/deckLayout";
import type { PieceInstance } from "../types";
import { shuffle } from "../utils/shuffle";
import { useReducedMotion } from "./useReducedMotion";
import { treeIntroPreviews } from "./shop/useGiftPreview";

type Slots = (string | null)[];

function readSlots(key: string) {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Array.isArray(saved) && saved.length === branchCount &&
        saved.every((id, i) => id === null || (typeof id === "string" && saved.indexOf(id) === i))) {
      return saved as Slots;
    }
  } catch { /* Storage may be unavailable in private browsing. */ }
  return null;
}

export function useTreeDeck(enabled: boolean, userId: string, catalog: PieceInstance[],
  size: { width: number; height: number }, maxBase: number, maxSpecial: number, equipped: string[]) {
  const key = `polyo:christmas-tree:v1:${userId}`;
  const reduced = useReducedMotion();
  const [saved] = useState(() => enabled ? readSlots(key) : null);
  const [slots, setSlots] = useState<Slots>(() => {
    // Branch positions are cosmetic. A local layout must never replace the server deck.
    if (saved && saved.filter(Boolean).length === equipped.length && equipped.every(id => saved.includes(id))) {
      return saved;
    }
    return Array.from({ length: branchCount }, (_, i) => equipped[i] ?? null);
  });
  const [intro, setIntro] = useState(() =>
    enabled && !reduced && (!saved || treeIntroPreviews?.has(userId) === true));
  const [nearest, setNearest] = useState<number | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  useEffect(() => {
    if (enabled) treeIntroPreviews?.delete(userId);
  }, [enabled, userId]);

  function saveLayout() {
    try { localStorage.setItem(key, JSON.stringify(slots)); }
    catch { /* The equipped blocks are already saved on the server. */ }
  }
  useEffect(() => {
    if (!intro) return;
    const timer = setTimeout(() => setIntro(false), 1380);
    return () => clearTimeout(timer);
  }, [intro]);

  const occupied = slots.map(id => catalog.find(piece => piece.id === id));
  const pieces = occupied.filter((piece): piece is PieceInstance => !!piece);
  function targets(piece: PieceInstance) {
    const matching = (item: PieceInstance) => !!item.special === !!piece.special;
    const full = pieces.filter(matching).length >= (piece.special ? maxSpecial : maxBase);
    return occupied.flatMap((item, index) => {
      if (item ? !matching(item) : full && !pieces.includes(piece)) return [];
      const anchor = branchPosition(index, size.width, size.height);
      return [{ index, x: anchor.x, y: anchor.y + size.height * .042, item }];
    });
  }
  function closest(piece: PieceInstance, point: Point) {
    let best = Math.max(32, Math.min(size.width * .12, size.height * .105));
    let result: number | null = null;
    for (const target of targets(piece)) {
      const distance = Math.hypot(point.x - target.x, point.y - target.y);
      if (distance < best) {
        best = distance;
        result = target.index;
      }
    }
    return result;
  }
  function hang(piece: PieceInstance, index: number) {
    if (!targets(piece).some(target => target.index === index)) return;
    const old = slots.indexOf(piece.id);
    const next = [...slots];
    if (old >= 0) next[old] = next[index];
    next[index] = piece.id;
    setAdded(piece.id);
    setSlots(next);
  }
  function randomize() {
    const base = shuffle(catalog.filter(piece => !piece.special)).slice(0, maxBase);
    const special = shuffle(catalog.filter(piece => piece.special)).slice(0, maxSpecial);
    const deck = [...base, ...special];
    setSlots(slots.map((_, i) => deck[i]?.id ?? null));
    setAdded(null);
  }
  return {
    intro, nearest, setNearest, added, pieces, slots, targets, closest, hang, randomize, saveLayout,
    remove: (id: string) => setSlots(current => current.map(item => item === id ? null : item)),
  };
}
