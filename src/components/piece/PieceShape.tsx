import { memo } from "react";
import { colorClass } from "../../mocks/gameData";
import { pieceBounds } from "../../utils/pieceUtils";
import type { PieceInstance } from "../../types";
import { useGameTheme, MinecraftTile, CatDecorations } from "../theme";
import {
  getThemeTileStyle,
  getSpecialAppearance,
} from "../../features/themes";
import { SPECIAL_LABELS, SPECIAL_SUMMARIES } from "../../mocks/specials";
import { pieceSprite, usePieceSheet } from "../../features/themes/pieceSprites";

interface PieceShapeProps {
  piece: PieceInstance;
  cellSize?: number;
  cellGap?: number;
  className?: string;
}

function PieceShape({
  piece,
  cellSize = 26,
  cellGap,
  className = "",
}: PieceShapeProps) {
  const theme = useGameTheme();
  const bounds = pieceBounds(piece);
  const sheet = usePieceSheet(theme.tileStyle === "cat" ? undefined : theme.id);
  const sprite = sheet ? pieceSprite(sheet, piece.color) : undefined;
  const filledColorClass = colorClass[piece.color] || colorClass["cyan"];

  return (
    <span
      className={`mini-grid ${className}`}
      data-game-theme={theme.id}
      data-piece-sprite={sprite ? theme.tileStyle : undefined}
      title={
        getSpecialAppearance(piece.color)
          ? `${SPECIAL_LABELS[getSpecialAppearance(piece.color)!]}: ${SPECIAL_SUMMARIES[getSpecialAppearance(piece.color)!]}`
          : undefined
      }
      style={
        {
          gridTemplateColumns: `repeat(${bounds.cols}, var(--mini-cell-size))`,
          gridTemplateRows: `repeat(${bounds.rows}, var(--mini-cell-size))`,
          ...sprite,
          "--mini-cell-gap": cellGap === undefined ? undefined : `${cellGap}px`,
          "--mini-cell-size": `${cellSize}px`,
          "--piece-span": Math.max(bounds.cols, bounds.rows),
        } as React.CSSProperties
      }
    >
      {Array.from({ length: bounds.rows * bounds.cols }, (_, index) => {
        const row = Math.floor(index / bounds.cols);
        const col = index % bounds.cols;
        const filled = piece.cells.some(([r, c]) => r === row && c === col);
        return (
          <span
            className={`mini-cell ${filled ? filledColorClass : ""}`}
            data-col={col}
            data-filled={filled ? "true" : "false"}
            data-special={
              filled ? getSpecialAppearance(piece.color) : undefined
            }
            data-row={row}
            style={filled ? getThemeTileStyle(theme, piece.color) : undefined}
            key={`${row}-${col}`}
          >
            {filled && theme.tileStyle === "jelly" && (
              <span
                className="jelly-tile-face"
                data-special={getSpecialAppearance(piece.color)}
                aria-hidden="true"
              />
            )}
            {filled && theme.tileStyle === "minecraft" && (
              <MinecraftTile color={piece.color} />
            )}
          </span>
        );
      })}
      {theme.tileStyle === "cat" && (
        <CatDecorations
          cells={piece.cells}
          rows={bounds.rows}
          cols={bounds.cols}
          identity={piece.uid}
          color={piece.color}
        />
      )}
    </span>
  );
}

export default memo(PieceShape);
