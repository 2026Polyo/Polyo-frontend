import { getCatCoatStyle, getSpecialAppearance } from "../../features/themes";
import type { CSSProperties } from "react";

/** Individual cells used by the paw and flying sticker effects. */
export default function CatTile({
  joined = "",
  color,
  row = 0,
  col = 0,
}: {
  joined?: string;
  color?: string | null;
  row?: number;
  col?: number;
}) {
  return (
    <span
      className="cat-tile-face"
      data-joined={joined}
      data-special={getSpecialAppearance(color)}
      style={{
        ...getCatCoatStyle(color),
        "--cat-pattern-row": row,
        "--cat-pattern-col": col,
      } as CSSProperties}
      aria-hidden="true"
    />
  );
}
