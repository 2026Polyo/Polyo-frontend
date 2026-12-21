import { getCatCoatStyle, getSpecialAppearance } from "../../features/themes";
import type { CSSProperties } from "react";

/** Keep mounted on empty board cells so filling, joining and reopening edges can transition. */
export default function CatTile({
  joined = "",
  filled = true,
  color,
  row = 0,
  col = 0,
  spritePosition,
}: {
  joined?: string;
  filled?: boolean;
  color?: string | null;
  row?: number;
  col?: number;
  spritePosition?: string;
}) {
  return (
    <span
      className="cat-tile-face"
      data-joined={joined}
      data-filled={filled}
      data-special={getSpecialAppearance(color)}
      style={spritePosition
        ? { "--cat-position": spritePosition } as CSSProperties
        : {
            ...getCatCoatStyle(color),
            "--cat-pattern-row": row,
            "--cat-pattern-col": col,
          } as CSSProperties}
      aria-hidden="true"
    />
  );
}
