import { BranchKnot, ChristmasTree, Snowfall, TreeSpace, WinterDeck, ornament } from "../components/ChristmasTree";
import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Check, Layers, Shuffle, Sparkles } from "lucide-react";
import { BackButton } from "../components/MenuControls";
import { PieceShape } from "../components/piece";
import { useGameTheme } from "../components/theme";
import { attach, boundsOf, packDeck, type PlacedPiece, type Point } from "../features/deckLayout";
import type { GameSessionResult } from "../hooks/useGameSession";
import { PIECES, PIECE_COLORS } from "../mocks/gameData";
import { SPECIAL_LABELS, SPECIAL_SUMMARIES } from "../mocks/specials";
import type { PieceInstance } from "../types";
import { blockName, createPieceInstance, pieceBounds } from "../utils/pieceUtils";
import "../styles/DeckScreen.css";

interface Drag extends Point {
  piece: PieceInstance;
  pointerId: number;
  start: Point;
  moving: boolean;
}

function fit(layout: PlacedPiece[], width: number, height: number, anchor: Point) {
  const { left, right, top, bottom } = boundsOf(layout);
  const cols = right - left || 1;
  const rows = bottom - top || 1;
  const step = Math.max(4, Math.min(56, (width - 24) / cols, (height - 24) / rows));
  const center = (size: number, span: number, fraction: number) =>
    Math.max(12, Math.min(size - 12 - span * step, size * fraction - span * step / 2));
  return {
    step,
    x: center(width, cols, anchor.x) - left * step,
    y: center(height, rows, anchor.y) - top * step,
  };
}

const middle = { x: 0.35, y: 0.5 };

export default function DeckScreen({
  availableBaseIds, baseLoadout, loadoutIds, stash, maxBase, maxSpecial,
  onAddBase, onRemoveBase, onAddSpecial, onRemoveSpecial, onRandomizeDeck, onCloseDeck,
}: GameSessionResult["startScreenProps"]) {
  const theme = useGameTheme();
  const christmas = theme.id === "theme_christmas";
  const Screen = christmas ? WinterDeck : "main";
  const [intro, setIntro] = useState(christmas);
  const Space = christmas ? TreeSpace : "div";
  const dragged = useRef(false);
  const space = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [swap, setSwap] = useState<PieceInstance | null>(null);
  const [specialTab, setSpecialTab] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [anchor, setAnchor] = useState(middle);
  const [placed, setPlaced] = useState<PlacedPiece[]>([]);
  const catalog = useMemo(() => {
    const basic = PIECES.filter(piece => availableBaseIds.includes(piece.id));
    return [...basic, ...stash].map((piece, index) => createPieceInstance({
      ...piece, color: piece.color ?? PIECE_COLORS[index % PIECE_COLORS.length],
    }));
  }, [availableBaseIds, stash]);
  const selected = useMemo(() => [...baseLoadout, ...loadoutIds]
    .map(id => catalog.find(piece => piece.id === id))
    .filter((piece): piece is PieceInstance => !!piece), [baseLoadout, loadoutIds, catalog]);
  const layout = useMemo(() => {
    if (selected.length === placed.length && selected.every(piece => placed.some(p => p.piece.id === piece.id))) {
      return placed;
    }
    return packDeck(selected);
  }, [selected, placed]);
  const view = fit(layout, size.width, size.height, anchor);
  const basicCount = selected.filter(piece => !piece.special).length;
  const specialCount = selected.length - basicCount;
  const full = specialTab ? specialCount >= maxSpecial : basicCount >= maxBase;
  const palette = catalog.filter(piece => Boolean(piece.special) === specialTab);

  useLayoutEffect(() => {
    const element = space.current!;
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function remove(piece: PieceInstance) {
    if (piece.special) onRemoveSpecial(piece.id);
    else onRemoveBase(piece.id);
    setPlaced([]);
    setAnchor(middle);
  }

  const repacked = useMemo(() => new Map<string, PlacedPiece[]>(), [layout]);

  function plan(piece: PieceInstance, point?: Point) {
    const target = point && {
      x: (point.x - view.x) / view.step,
      y: (point.y - view.y) / view.step,
    };
    const existing = layout.find(item => item.piece.id === piece.id);
    let replaced = existing;
    if (!existing && full) {
      let nearest = Infinity;
      for (const [index, item] of layout.entries()) {
        if (Boolean(item.piece.special) !== Boolean(piece.special)) continue;
        if (christmas && point) {
          const slot = ornament(item.piece, index, size.width, size.height);
          const { rows, cols } = pieceBounds(item.piece);
          const distance = Math.hypot(point.x - slot.left - cols * slot.step / 2,
            point.y - slot.top - rows * slot.step / 2);
          if (distance < nearest) {
            nearest = distance;
            replaced = item;
          }
          continue;
        }
        for (const [row, col] of item.piece.cells) {
          const distance = target
            ? Math.hypot(item.x + col + 0.5 - target.x, item.y + row + 0.5 - target.y)
            : 0;
          if (distance < nearest) {
            nearest = distance;
            replaced = item;
          }
        }
      }
    }
    let remaining = layout;
    if (replaced) {
      const id = replaced.piece.id;
      remaining = repacked.get(id) ?? packDeck(layout.filter(item => item !== replaced).map(item => item.piece));
      repacked.set(id, remaining);
    }
    const base = fit(remaining, size.width, size.height, anchor);
    const aim = point && {
      x: (point.x - base.x) / base.step,
      y: (point.y - base.y) / base.step,
    };
    const next = [...remaining, attach(remaining, piece, aim)];
    const origin = !remaining.length && point
      ? { x: point.x / size.width, y: point.y / size.height }
      : anchor;
    return { next, origin, replaced, existing };
  }

  function commit(piece: PieceInstance, point?: Point) {
    const { next, origin, replaced, existing } = plan(piece, point);
    if (!existing) {
      if (replaced) remove(replaced.piece);
      if (piece.special) onAddSpecial(piece.id);
      else onAddBase(piece.id);
    }
    setAnchor(origin);
    setPlaced(next);
  }

  function localPoint(x: number, y: number) {
    const rect = space.current?.getBoundingClientRect();
    if (!rect || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return;
    return { x: x - rect.left, y: y - rect.top };
  }

  function begin(event: PointerEvent<HTMLButtonElement>, piece: PieceInstance) {
    if (event.button !== 0 || drag) return;
    setSwap(null);
    dragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = { x: event.clientX, y: event.clientY };
    setDrag({ ...start, start, piece, pointerId: event.pointerId, moving: false });
  }

  function move(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const x = event.clientX, y = event.clientY;
    if (!drag.moving && Math.hypot(x - drag.start.x, y - drag.start.y) < 5) return;
    dragged.current = true;
    setDrag({ ...drag, x, y, moving: true });
  }

  function end(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    setDrag(null);
    if (!drag.moving) return;
    const point = localPoint(event.clientX, event.clientY);
    if (point) commit(drag.piece, point);
  }

  const point = drag?.moving && localPoint(drag.x, drag.y);
  const preview = point && drag ? plan(drag.piece, point) : null;
  const shown = preview?.next ?? layout;
  const frame = preview ? fit(shown, size.width, size.height, preview.origin) : view;
  const incoming = preview && preview.next[preview.next.length - 1];
  const replacing = preview && !preview.existing && preview.replaced;

  return (
    <Screen className="deck-screen menu-scene" data-game-theme={theme.id}
      onPointerDownCapture={intro ? () => setIntro(false) : undefined}
      onKeyDownCapture={intro ? () => setIntro(false) : undefined}
      onPointerMove={move} onPointerUp={end} onPointerCancel={() => setDrag(null)}
      onKeyDown={event => { if (event.key === "Escape") { setDrag(null); setSwap(null); } }}>
      {christmas && <Snowfall />}
      <header className="builder-header">
        <BackButton onClick={onCloseDeck} />
        <h1 className="menu-title">덱 구성</h1>
        <button className="menu-button menu-primary" disabled={basicCount !== maxBase} onClick={onCloseDeck}>
          <Check size={18} /> 완료
        </button>
      </header>
      <div className="builder-body">
        <section className="builder-workspace">
          <div className="builder-toolbar">
            <h2>내 덱</h2>
            <span>기본 <b>{basicCount}/{maxBase}</b></span>
            <span>특수 <b>{specialCount}/{maxSpecial}</b></span>
            <button className="menu-button" onClick={() => {
              setSwap(null);
              setPlaced([]);
              setAnchor(middle);
              onRandomizeDeck();
            }}><Shuffle size={16} /> 랜덤 덱 구성</button>
          </div>
          <Space className="builder-space" ref={space} data-intro={intro || undefined}>
            {christmas && <ChristmasTree />}
            {shown.map(({ piece, x, y }, index) => {
              if (christmas && !size.width) return null;
              const hanger = christmas ? ornament(piece, index, size.width, size.height) : null;
              const slot = hanger ?? { left: frame.x + x * frame.step, top: frame.y + y * frame.step, step: frame.step };
              const shape = <PieceShape piece={piece} cellSize={slot.step - 2} cellGap={2} />;
              return (
              <button key={piece.id} className="placed-block"
                aria-label={blockName(piece) + (swap ? " 교체" : " 덱에서 빼기")}
                data-preview={incoming?.piece.id === piece.id || undefined}
                style={{ left: slot.left, top: slot.top, ...(hanger && {
                  "--cord": `${hanger.cord}px`, "--hook": `${hanger.hook}px`, "--order": shown.length - 1 - index,
                }) }}
                onClick={() => {
                  if (!swap) return remove(piece);
                  if (Boolean(swap.special) !== Boolean(piece.special)) return;
                  const [row, col] = piece.cells[0];
                  commit(swap, christmas ? { x: slot.left + 2, y: slot.top + 2 } : { x: view.x + (x + col + 0.5) * view.step, y: view.y + (y + row + 0.5) * view.step });
                  setSwap(null);
                }}>
                {hanger ? (
                  <>
                    <BranchKnot />
                    <span className="pendant">{shape}</span>
                  </>
                ) : shape}
                {!drag?.moving && (
                  <span
                    className="placed-block-info"
                    data-below={slot.top < 100 || undefined}
                    aria-hidden="true"
                  >
                    <strong>{blockName(piece)}</strong>
                    {piece.special && <span>{SPECIAL_SUMMARIES[piece.special]}</span>}
                  </span>
                )}
              </button>
              );
            })}
          </Space>
        </section>
        <section className="builder-library">
          <h2>보유 블록</h2>
          <div className="builder-tabs">
            <button aria-pressed={!specialTab} onClick={() => { setSwap(null); setSpecialTab(false); }}><Layers size={16}/> 기본</button>
            <button aria-pressed={specialTab} onClick={() => { setSwap(null); setSpecialTab(true); }}><Sparkles size={16}/> 특수</button>
          </div>
          <div className="builder-palette" key={String(specialTab)}>
            {!palette.length && <p>아직 해금한 특수 블록이 없습니다.</p>}
            {palette.map(piece => {
              const active = selected.includes(piece);
              const { rows, cols } = pieceBounds(piece);
              return (
                <button key={piece.id} aria-pressed={active || swap === piece}
                  data-replaced={!!replacing && replacing.piece.id === piece.id || undefined}
                  aria-label={blockName(piece) + (active ? " 덱에서 빼기" : " 덱에 넣기")}
                  onPointerDown={event => begin(event, piece)}
                  onLostPointerCapture={() => setDrag(null)}
                  onClick={event => {
                    if (event.detail && dragged.current) return;
                    if (active) remove(piece);
                    else if (full) setSwap(piece);
                    else commit(piece);
                  }}>
                  {active && <Check className="builder-check" size={16} />}
                  <PieceShape piece={piece} cellGap={2} cellSize={Math.min(18, 50 / Math.max(rows, cols) - 2)} />
                  {piece.special && <small>{SPECIAL_LABELS[piece.special]}</small>}
                </button>
              );
            })}
          </div>
        </section>
      </div>
      {drag?.moving && <div className="builder-drag" aria-hidden="true"
        style={{ left: drag.x, top: drag.y, opacity: point ? 0.55 : 1 }}>
        <PieceShape piece={drag.piece} cellSize={view.step - 2} cellGap={2} />
      </div>}
    </Screen>
  );
}
