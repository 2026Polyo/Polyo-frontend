import { useId, useMemo } from "react";
import { BoardEffects, CatBoardEffects, CatPawDefinition, JellyBoardEffects, MinecraftBoardEffects, useGameTheme } from "./theme";
import type { Board, PieceInstance } from "../types";
import type { BoardFeedback } from "../features/themes";
import { pieceBounds } from "../utils/pieceUtils";
import "../styles/Board.css";

export default function DeckClearEffect({ piece }: { piece: PieceInstance }) {
  const theme = useGameTheme();
  const pawId = useId();
  const { rows, cols } = pieceBounds(piece);
  const feedback = useMemo<BoardFeedback>(() => ({
    id: 1,
    placed: [],
    cleared: piece.cells.map(([row, col]) => ({ row, col, color: piece.color })),
    clearedLines: 1,
  }), [piece]);
  const board = useMemo<Board>(() => Array.from({ length: 8 }, (_, row) =>
    Array.from({ length: 8 }, (_, col) =>
      piece.cells.some(([r, c]) => r === row && c === col) ? piece.color : null,
    ),
  ), [piece]);

  return (
    <span className="deck-clear-effect" aria-hidden="true" style={{
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
    }}>
      {theme.effects === "pixel" && <BoardEffects feedback={feedback} />}
      {theme.tileStyle === "jelly" && <JellyBoardEffects feedback={feedback} />}
      {theme.tileStyle === "minecraft" && <MinecraftBoardEffects feedback={feedback} />}
      {theme.tileStyle === "cat" && <>
        <CatPawDefinition id={pawId} />
        <CatBoardEffects feedback={feedback} board={board} pawId={pawId} />
      </>}
    </span>
  );
}
