import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Board as BoardView } from "../../components/game";
import { PieceShape } from "../../components/piece";
import { ThemeScope } from "../../components/theme";
import { getCatConnections } from "../themes/catConnections";
import { getGameTheme } from "../themes/gameThemes";
import type { Board, PieceInstance } from "../../types";

const makeBoard = (): Board =>
  Array.from({ length: 8 }, () => Array(8).fill(null));
const piece: PieceInstance = {
  id: "square-2x2",
  uid: "cat-test",
  color: "cyan",
  cells: [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ],
};
function renderBoard(
  board: Board,
  clearing = new Set<string>(),
  previewClearing = new Set<string>(),
) {
  return renderToStaticMarkup(
    <ThemeScope themeId="theme_cat">
      <BoardView
        board={board}
        boardRef={{ current: null }}
        clearingCells={clearing}
        hoverCell={null}
        onCellClick={() => {}}
        onCellEnter={() => {}}
        onCellLeave={() => {}}
        previewCells={new Set()}
        previewClearingCells={previewClearing}
        selectedPiece={null}
      />
    </ThemeScope>,
  );
}
function outlines(markup: string) {
  const surface = markup.split('class="cat-surfaces"')[1]?.split("</svg>")[0];
  return [...(surface ?? "").matchAll(/<path d="([^"]+)"/g)].map((match) => match[1]);
}
describe("cat connected surfaces", () => {
  it("marks each preview cell once and skips cells already clearing", () => {
    const cells = new Set<string>();
    for (let index = 0; index < 8; index++) {
      cells.add(`2-${index}`);
      cells.add(`${index}-3`);
    }
    const markup = renderBoard(makeBoard(), new Set(["2-0"]), cells);
    expect(markup.match(/class="cat-clear-preview-paw"/g)).toHaveLength(14);
    expect(markup).not.toContain('style="grid-row:3;grid-column:1"');
    expect(renderBoard(makeBoard())).not.toContain("cat-clear-preview");
  });
  it("connects all four occupied sides across different colours but never diagonals", () => {
    const board = makeBoard();
    board[3][3] = "cyan";
    for (const [r, c] of [
      [2, 3],
      [3, 4],
      [4, 3],
      [3, 2],
    ])
      board[r][c] = "pink";
    expect(getCatConnections((r, c) => Boolean(board[r]?.[c]), 3, 3)).toBe(
      "top right bottom left",
    );
    expect(getCatConnections((r, c) => Boolean(board[r]?.[c]), 0, 0)).toBe("");
    const diagonal = makeBoard();
    diagonal[1][1] = "cyan";
    diagonal[2][2] = "pink";
    expect(outlines(renderBoard(diagonal))).toHaveLength(2);
  });
  it("uses one continuous contour for each rotation of an L and rounds the inside turn", () => {
    for (const missing of [0, 1, 2, 3]) {
      const board = makeBoard();
      for (let i = 0; i < 4; i++) {
        if (i !== missing) board[Math.floor(i / 2)][i % 2] = "cyan";
      }
      const paths = outlines(renderBoard(board));
      expect(paths).toHaveLength(1);
      expect(paths[0].match(/M/g)).toHaveLength(1);
      expect(paths[0].match(/A/g)).toHaveLength(6);
      expect(paths[0].match(/ 0 0 0 /g)).toHaveLength(1);
      expect(paths[0]).toMatch(/Z$/);
    }
  });
  it("preserves the hole in a connected ring", () => {
    const board = makeBoard();
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++)
        if (r !== 1 || c !== 1) board[r][c] = "cyan";
    const paths = outlines(renderBoard(board));
    expect(paths).toHaveLength(1);
    expect(paths[0].match(/Z/g)).toHaveLength(2);
  });
  it("reopens only the exposed edges when a neighbouring cell clears and preserves saved colour data", () => {
    const board = makeBoard();
    board[2][2] = "cyan";
    board[2][3] = "rose";
    board[3][2] = "lime";
    const before = structuredClone(board);
    const original = outlines(renderBoard(board));
    const clearing = outlines(renderBoard(board, new Set(["2-3"])));
    expect(clearing).not.toEqual(original);
    expect(board).toEqual(before);
    board[2][3] = null;
    expect(outlines(renderBoard(board))).toEqual(clearing);
  });
  it("joins square tray cells without merging diagonal disconnected pieces", () => {
    const markup = renderToStaticMarkup(
      <ThemeScope themeId="theme_cat">
        <PieceShape piece={piece} />
      </ThemeScope>,
    );
    const paths = outlines(markup);
    expect(paths).toHaveLength(1);
    expect(paths[0].match(/A/g)).toHaveLength(4);
    const classic = renderToStaticMarkup(
      <ThemeScope themeId="theme_classic">
        <PieceShape piece={piece} />
      </ThemeScope>,
    );
    expect(classic).not.toContain("cat-surfaces");
    expect(new Set(Object.values(getGameTheme("theme_cat").palette))).toEqual(
      new Set(["#ffffff"]),
    );
    expect(getGameTheme("theme_cat").soundMode).toBe("custom");
  });
});
