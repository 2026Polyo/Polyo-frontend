import { useDragPosition } from "./useDragPosition";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MAX_SNAP_DISTANCE } from "../constants/config";
import {
  getBoardCellFromPoint,
  getDragPreviewPoint,
} from "../utils/pointerPlacement";
import {
  getClosestPlacement,
  getPlacementDistanceSquared,
  getPlacementPreview,
} from "../utils/placement";
import type {
  AnchorOffset,
  Board,
  BoardMetrics,
  CellCoord,
  PieceInstance,
  PlacementPosition,
  PointerPoint,
} from "../types";

const NO_CELLS: Set<string> = new Set();

interface UsePieceSelectionParams {
  augmentChoiceOpen: boolean;
  availablePieces: PieceInstance[];
  board: Board;
  isPlaying: boolean;
  onPlace: (piece: PieceInstance, row: number, col: number) => void;
  /** Reusable palettes cancel a moved drag on release, including invalid/outside drops. */
  clearSelectionOnDrop?: boolean;
}

export interface UsePieceSelectionResult {
  anchorCell: CellCoord | null;
  boardMetrics: BoardMetrics;
  boardRef: React.RefObject<HTMLDivElement | null>;
  clearSelection: () => void;
  closestPlacementCell: PlacementPosition | null;
  cursorAnchorOffset: AnchorOffset | null;
  cursorPiece: PieceInstance | null;
  cursorVisible: boolean;
  cursorRef: (node: HTMLDivElement | null) => void;
  handlePieceSelect: (
    piece: PieceInstance,
    event: React.PointerEvent<HTMLButtonElement>,
    nextAnchorCell: CellCoord,
  ) => void;
  handlePieceActivate: (piece: PieceInstance) => void;
  hoverCell: PlacementPosition | null;
  invalidPreview: boolean;
  previewCells: Set<string>;
  previewClearingCells: Set<string>;
  selectedPiece: PieceInstance | null;
  setHoverCell: React.Dispatch<React.SetStateAction<PlacementPosition | null>>;
}

export function usePieceSelection({
  augmentChoiceOpen,
  availablePieces,
  board,
  isPlaying,
  onPlace,
  clearSelectionOnDrop = false,
}: UsePieceSelectionParams): UsePieceSelectionResult {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cursorPiece, setCursorPiece] = useState<PieceInstance | null>(null);
  const [anchorCell, setAnchorCell] = useState<CellCoord | null>(null);
  const [hoverCell, setHoverCell] = useState<PlacementPosition | null>(null);
  const [cursorVisible, setCursorVisible] = useState(false);
  const { bind: cursorRef, move: moveCursor, cancel: cancelCursor } = useDragPosition();
  const [boardMetrics, setBoardMetrics] = useState<BoardMetrics>({
    cellGap: 2,
    cellSize: 26,
  });
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    start: PointerPoint;
    pointerType: string;
    moved: boolean;
  } | null>(null);
  const placeRef = useRef(onPlace);

  useEffect(() => {
    placeRef.current = onPlace;
  }, [onPlace]);

  const selectedPiece =
    availablePieces.find((p) => p.uid === selectedId) ?? null;

  const clearSelection = useCallback(() => {
    cancelCursor();
    dragRef.current = null;
    setSelectedId(null);
    setCursorPiece(null);
    setAnchorCell(null);
    setHoverCell(null);
    setCursorVisible(false);
  }, [cancelCursor]);

  useEffect(() => {
    if (augmentChoiceOpen || !isPlaying) clearSelection();
  }, [augmentChoiceOpen, isPlaying, clearSelection]);

  useEffect(() => {
    if (!isPlaying) return undefined;

    function updateBoardMetrics() {
      const el = boardRef.current;
      const firstCell = el?.querySelector(".board-cell");
      const secondCell = el?.querySelectorAll(".board-cell")[1];
      if (!firstCell) return;
      const firstRect = firstCell.getBoundingClientRect();
      const secondRect = secondCell?.getBoundingClientRect();
      const cellGap = secondRect
        ? Math.max(0, secondRect.left - firstRect.right)
        : 2;
      setBoardMetrics({ cellGap, cellSize: firstRect.width });
    }

    updateBoardMetrics();
    const observer = new ResizeObserver(updateBoardMetrics);
    if (boardRef.current) observer.observe(boardRef.current);
    window.addEventListener("resize", updateBoardMetrics);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateBoardMetrics);
    };
  }, [isPlaying]);

  useEffect(() => {
    if (!selectedPiece || augmentChoiceOpen || !isPlaying) {
      dragRef.current = null;
      setCursorPiece(null);
      setAnchorCell(null);
      setCursorVisible(false);
      return undefined;
    }

    function cellAt(point: PointerPoint): PlacementPosition | null {
      const firstCell = boardRef.current?.querySelector(".board-cell");
      if (!firstCell) return null;
      const rect = firstCell.getBoundingClientRect();
      return getBoardCellFromPoint(point, {
        ...boardMetrics,
        left: rect.left,
        top: rect.top,
      });
    }

    function previewAt(point: PointerPoint) {
      const cell = cellAt(point);
      setHoverCell(previous => previous?.row === cell?.row && previous?.col === cell?.col ? previous : cell);
    }

    function handlePointerMove(event: PointerEvent) {
      const drag = dragRef.current;
      if (drag && event.pointerId !== drag.pointerId) return;
      if (!drag && event.pointerType !== "mouse") return;
      const point = { x: event.clientX, y: event.clientY };
      if (drag) {
        drag.moved ||=
          Math.hypot(point.x - drag.start.x, point.y - drag.start.y) >= 6;
        if (!drag.moved && drag.pointerType === "touch") return;
      }
      const previewPoint = drag
        ? getDragPreviewPoint(point, drag.pointerType)
        : point;
      setCursorPiece(selectedPiece);
      setCursorVisible(true);
      moveCursor(previewPoint, previewAt);
    }

    function handlePointerUp(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      dragRef.current = null;
      cancelCursor();
      if (drag.pointerType === "touch") {
        setCursorVisible(false);
        setHoverCell(null);
      }
      if (!drag.moved || !anchorCell) return;
      const cell = cellAt(
        getDragPreviewPoint(
          { x: event.clientX, y: event.clientY },
          drag.pointerType,
        ),
      );
      if (clearSelectionOnDrop) clearSelection();
      if (!cell) return;
      const target = {
        row: cell.row - anchorCell[0],
        col: cell.col - anchorCell[1],
      };
      const closest = getClosestPlacement(board, selectedPiece, target);
      if (
        closest &&
        getPlacementDistanceSquared(target, closest) <= MAX_SNAP_DISTANCE ** 2
      ) {
        placeRef.current(selectedPiece!, closest.row, closest.col);
      }
    }

    function handlePointerCancel(event: PointerEvent) {
      if (dragRef.current?.pointerId === event.pointerId) clearSelection();
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Element &&
        (event.target.closest(".board") || event.target.closest(".tray"))
      ) {
        return;
      }
      clearSelection();
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
    window.addEventListener("blur", clearSelection);
    return () => {
      cancelCursor();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
      window.removeEventListener("blur", clearSelection);
    };
  }, [
    selectedPiece,
    anchorCell,
    board,
    boardMetrics,
    augmentChoiceOpen,
    isPlaying,
    clearSelection,
    clearSelectionOnDrop,
    moveCursor,
    cancelCursor,
  ]);

  const placementCell = useMemo<PlacementPosition | null>(() => {
    if (!selectedPiece || !hoverCell || !anchorCell) return null;
    return {
      row: hoverCell.row - anchorCell[0],
      col: hoverCell.col - anchorCell[1],
    };
  }, [selectedPiece, hoverCell, anchorCell]);

  const closestPlacementCell = useMemo(
    () => getClosestPlacement(board, selectedPiece, placementCell),
    [board, selectedPiece, placementCell],
  );

  const invalidPreview = Boolean(
    selectedPiece &&
      placementCell &&
      (!closestPlacementCell ||
        getPlacementDistanceSquared(placementCell, closestPlacementCell) >
          MAX_SNAP_DISTANCE ** 2),
  );

  const cursorAnchorOffset: AnchorOffset | null = anchorCell
    ? {
        x:
          anchorCell[1] * (boardMetrics.cellSize + boardMetrics.cellGap) +
          boardMetrics.cellSize / 2,
        y:
          anchorCell[0] * (boardMetrics.cellSize + boardMetrics.cellGap) +
          boardMetrics.cellSize / 2,
      }
    : null;

  // Shared with the match's rival preview, so both show the same fill and clear highlights.
  const placementPreview = useMemo(() => {
    if (!selectedPiece || !closestPlacementCell || invalidPreview) return null;
    return getPlacementPreview(
      board,
      selectedPiece,
      closestPlacementCell.row,
      closestPlacementCell.col,
    );
  }, [board, closestPlacementCell, invalidPreview, selectedPiece]);
  const previewCells = placementPreview?.cells ?? NO_CELLS;
  const previewClearingCells = placementPreview?.clearingCells ?? NO_CELLS;

  const handlePieceSelect = useCallback(
    (
      piece: PieceInstance,
      event: React.PointerEvent<HTMLButtonElement>,
      nextAnchorCell: CellCoord,
    ) => {
      if (
        augmentChoiceOpen ||
        !isPlaying ||
        !event.isPrimary ||
        event.button !== 0
      )
        return;
      event.preventDefault();

      if (piece.uid === selectedId) {
        clearSelection();
        return;
      }

      setSelectedId(piece.uid);
      setCursorPiece(piece);
      setAnchorCell(nextAnchorCell);
      setHoverCell(null);
      const point = { x: event.clientX, y: event.clientY };
      cancelCursor();
      setCursorVisible(event.pointerType !== "touch");
      if (event.pointerType !== "touch") moveCursor(point);
      dragRef.current = {
        pointerId: event.pointerId,
        start: point,
        pointerType: event.pointerType,
        moved: false,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [augmentChoiceOpen, isPlaying, selectedId, clearSelection, moveCursor, cancelCursor],
  );

  const handlePieceActivate = useCallback(
    (piece: PieceInstance) => {
      if (augmentChoiceOpen || !isPlaying) return;
      clearSelection();
      if (piece.uid === selectedId) return;
      setSelectedId(piece.uid);
      setAnchorCell(piece.cells[0]);
    },
    [augmentChoiceOpen, isPlaying, selectedId, clearSelection],
  );

  return {
    anchorCell,
    boardMetrics,
    boardRef,
    clearSelection,
    closestPlacementCell,
    cursorAnchorOffset,
    cursorPiece,
    cursorRef,
    cursorVisible,
    handlePieceSelect,
    handlePieceActivate,
    hoverCell,
    invalidPreview,
    previewCells,
    previewClearingCells,
    selectedPiece,
    setHoverCell,
  };
}
