import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PieceTray } from "../../components/piece";
import type { PieceInstance } from "../../types";

it("keeps only the submitted slot empty until a placement resolves", () => {
  const piece: PieceInstance = {
    id: "monomino-single",
    uid: "first",
    color: "cyan",
    cells: [[0, 0]],
  };
  const tray = [piece, { ...piece, uid: "second" }, null];
  function render(placingId?: string) {
    return renderToStaticMarkup(
      <PieceTray
        tray={tray}
        selectedId={null}
        placingId={placingId}
        disabled={Boolean(placingId)}
        onEmptySlotClick={vi.fn()}
        onPieceSelect={vi.fn()}
        onPieceActivate={vi.fn()}
      />,
    );
  }

  const pending = render("second");
  expect(pending.match(/<button/g)).toHaveLength(1);
  expect(pending.match(/class="piece-preview empty"/g)).toHaveLength(2);
  expect(pending.indexOf("<button")).toBeLessThan(pending.indexOf("piece-preview empty"));
  expect(render().match(/<button/g)).toHaveLength(2);
  expect(render("previous-turn").match(/<button/g)).toHaveLength(2);
});
