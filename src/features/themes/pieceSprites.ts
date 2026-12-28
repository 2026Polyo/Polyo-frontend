import { useSyncExternalStore, type CSSProperties } from "react";
import classic from "../../asset/theme/pieces/classic.webp";
import christmas from "../../asset/theme/pieces/christmas.webp";
import neon from "../../asset/theme/pieces/neon.webp";
import type { GameThemeId } from "./gameThemes";

// Sprite order is fixed independently of the order of the game palette.
const coats = ["ghost", "line", "echo", "golden", "bomb", "fill", "boost"];
const colors = [
  "cyan", "lime", "amber", "rose", "violet", "blue",
  "teal", "orange", "pink", "green", "indigo", ...coats,
];
// All visible copies switch together. A failed decode keeps the CSS fallback
// and lets the next preview retry, without reloading on every tray change.
function createSheet(src?: string) {
  let image: HTMLImageElement | undefined;
  let ready = false;
  const listeners = new Set<() => void>();
  return {
    current: () => ready ? src : undefined,
    subscribe(notify: () => void) {
      if (!src || ready || typeof Image === "undefined" || !Image.prototype.decode)
        return () => {};
      listeners.add(notify);
      if (!image) {
        image = new Image();
        image.src = src;
        image.decode().then(() => {
          ready = true;
          listeners.forEach((update) => update());
          listeners.clear();
        }, () => { image = undefined; });
      }
      return () => { listeners.delete(notify); };
    },
  };
}

const noSheet = createSheet();
const sheets = {
  theme_classic: createSheet(classic),
  theme_christmas: createSheet(christmas),
  theme_neon: createSheet(neon),
  theme_cat: noSheet,
  theme_jelly: noSheet,
  theme_minecraft: noSheet,
};
const serverSnapshot = () => undefined;

export function usePieceSheet(theme?: GameThemeId) {
  const sheet = theme ? sheets[theme] : noSheet;
  return useSyncExternalStore(sheet.subscribe, sheet.current, serverSnapshot);
}

export function pieceSprite(src: string, color: string) {
  const index = Math.max(0, colors.indexOf(color));
  return {
    "--piece-sheet": `url("${src}")`,
    "--piece-position": `${(index % 6) * 20}% ${Math.floor(index / 6) * 50}%`,
  } as CSSProperties;
}
