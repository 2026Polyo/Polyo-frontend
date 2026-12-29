import { BranchKnot, ChristmasTree, TreeSpace, WinterDeck, ornament } from "../components/ChristmasTree";
import { shuffle } from "../utils/shuffle";
import { useTreeDeck } from "../hooks/useTreeDeck";
import { useDragPosition } from "../hooks/useDragPosition";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { ArrowLeftRight, Check, Layers, Plus, Shuffle, Sparkles } from "lucide-react";
import { SantaSleigh } from "../components/SantaSleigh";
import { Snowman } from "../components/Snowman";
import { WinterLandscape } from "../components/WinterLandscape";
import { BackButton } from "../components/MenuControls";
import DeckClearEffect from "../components/DeckClearEffect";
import { PieceShape } from "../components/piece";
import { CatPawDefinition, useGameTheme } from "../components/theme";
import { getClearEffectDurationMs } from "../features/themes";
import { CLEAR_HIGHLIGHT_MS } from "../constants/config";
import { attach, boundsOf, packDeck, type PlacedPiece, type Point } from "../features/deckLayout";
import type { GameSessionResult } from "../hooks/useGameSession";
import { PIECES, PIECE_COLORS } from "../mocks/gameData";
import { SPECIAL_LABELS, SPECIAL_SUMMARIES } from "../mocks/specials";
import type { PieceInstance } from "../types";
import { blockName, createPieceInstance, pieceBounds } from "../utils/pieceUtils";
import "../styles/DeckScreen.css";

interface Drag {
  piece: PieceInstance;
  pointerId: number;
  start: Point;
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

const middle = { x: 0.5, y: 0.5 };

type DeckProps = GameSessionResult["startScreenProps"] & { userId: string };

export default function DeckScreen(props: DeckProps) {
  if (props.deckReady) return <DeckEditor {...props} />;
  return (
    <main className="deck-screen menu-scene deck-loading">
      <BackButton onClick={props.onCloseDeck} />
      <p role="status">{props.deckLoadFailed ? "덱을 불러오지 못했습니다." : "덱을 불러오는 중입니다."}</p>
      {props.deckLoadFailed && <button className="menu-button menu-primary" onClick={props.retryDeck}>다시 시도</button>}
    </main>
  );
}

function DeckEditor({
  userId, availableBaseIds, baseLoadout, loadoutIds, stash, maxBase, maxSpecial,
  onSaveDeck, onCloseDeck,
}: DeckProps) {
  const [draft, setDraft] = useState(() => [...baseLoadout, ...loadoutIds]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const theme = useGameTheme();
  const christmas = theme.id === "theme_christmas";
  const Screen = christmas ? WinterDeck : "main";
  const Space = christmas ? TreeSpace : "div";
  const dragged = useRef(false);
  const space = useRef<HTMLDivElement>(null);
  const library = useRef<HTMLElement>(null);
  const arrival = useRef<{ id: string; point: Point } | null>(null);
  const blockElements = useRef(new Map<string, HTMLButtonElement>());
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [swap, setSwap] = useState<PieceInstance | null>(null);
  const [specialTab, setSpecialTab] = useState(false);
  const drag = useRef<Drag | null>(null);
  const [movingPiece, setMovingPiece] = useState<PieceInstance | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const cursor = useDragPosition(true);
  const [clearingId, setClearingId] = useState<string | null>(null);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pawId = useId();
  const [placed, setPlaced] = useState<PlacedPiece[]>([]);
  const catalog = useMemo(() => {
    const basic = PIECES.filter(piece => availableBaseIds.includes(piece.id));
    return [...basic, ...stash].map((piece, index) => createPieceInstance({
      ...piece, color: piece.color ?? PIECE_COLORS[index % PIECE_COLORS.length],
    }));
  }, [availableBaseIds, stash]);
  const tree = useTreeDeck(christmas, userId, catalog, size, maxBase, maxSpecial, draft);
  const currentDeck = useMemo(() => draft
    .map(id => catalog.find(piece => piece.id === id))
    .filter((piece): piece is PieceInstance => !!piece), [draft, catalog]);
  const selected = christmas ? tree.pieces : currentDeck;
  const layout = useMemo(() => {
    if (christmas) return selected.map(piece => ({ piece, x: 0, y: 0 }));
    if (selected.length === placed.length && selected.every(piece => placed.some(p => p.piece.id === piece.id))) {
      return placed;
    }
    return packDeck(selected);
  }, [selected, placed, christmas]);
  const view = fit(layout, size.width, size.height, middle);
  const basicCount = selected.filter(piece => !piece.special).length;
  const specialCount = selected.length - basicCount;
  const full = specialTab ? specialCount >= maxSpecial : basicCount >= maxBase;
  const palette = catalog.filter(piece => Boolean(piece.special) === specialTab);

  useLayoutEffect(() => {
    const element = space.current!;
    const updateSize = () => {
      const area = element.getBoundingClientRect();
      const panel = library.current?.getBoundingClientRect();
      // TreeSpace already excludes the library, which sits below it on mobile.
      const width = christmas ? element.clientWidth : Math.max(0, (panel?.left ?? area.right) - area.left);
      setSize({ width, height: christmas ? element.clientHeight : area.height });
    };
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    if (library.current) observer.observe(library.current);
    updateSize();
    return () => observer.disconnect();
  }, [christmas]);

  useEffect(() => () => {
    if (clearTimer.current) clearTimeout(clearTimer.current);
  }, []);

  useLayoutEffect(() => {
    const pending = arrival.current;
    if (!pending) return;
    const element = blockElements.current.get(pending.id);
    const container = space.current;
    if (!element || !container) return;
    arrival.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bounds = element.getBoundingClientRect();
    const area = container.getBoundingClientRect();
    const dx = area.left + pending.point.x - (bounds.left + bounds.width / 2);
    const dy = area.top + pending.point.y - (bounds.top + bounds.height / 2);
    const animation = element.animate(
      [{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }],
      { duration: 650, easing: "cubic-bezier(0.25, 0.1, 0.25, 1)" },
    );
    return () => animation.cancel();
  }, [placed]);

  async function finishDeck() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveDeck({
        deck: selected.filter(piece => !piece.special).map(piece => piece.id),
        specials: selected.filter(piece => piece.special).map(piece => piece.id),
      });
      if (christmas) tree.saveLayout();
      onCloseDeck();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "덱을 저장하지 못했습니다.");
      setSaving(false);
    }
  }

  function remove(piece: PieceInstance) {
    if (christmas) return tree.remove(piece.id);
    setDraft(ids => ids.filter(id => id !== piece.id));
    setPlaced([]);
  }

  function removeWithEffect(piece: PieceInstance) {
    if (clearTimer.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      remove(piece);
      return;
    }
    setClearingId(piece.id);
    const duration = Math.max(CLEAR_HIGHLIGHT_MS, getClearEffectDurationMs(theme.effects, piece.cells.length, 1));
    clearTimer.current = setTimeout(() => {
      remove(piece);
      setClearingId(null);
      clearTimer.current = null;
    }, duration);
  }

  function findReplacement(piece: PieceInstance, point?: Point) {
    const target = point && {
      x: (point.x - view.x) / view.step,
      y: (point.y - view.y) / view.step,
    };
    const existing = layout.find(item => item.piece.id === piece.id);
    let replaced = existing;
    if (!existing && full) {
      let nearest = Infinity;
      for (const item of layout) {
        if (Boolean(item.piece.special) !== Boolean(piece.special)) continue;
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
    return { existing, replaced };
  }

  function commit(piece: PieceInstance, point?: Point) {
    if (christmas) {
      const index = point && tree.closest(piece, point);
      if (index != null) tree.hang(piece, index);
      return;
    }
    const { existing, replaced } = findReplacement(piece, point);
    let remaining = layout;
    if (replaced) {
      remaining = packDeck(layout.filter(item => item !== replaced).map(item => item.piece));
    }
    const base = fit(remaining, size.width, size.height, middle);
    const aim = point && {
      x: (point.x - base.x) / base.step,
      y: (point.y - base.y) / base.step,
    };
    const next = [...remaining, attach(remaining, piece, aim)];
    arrival.current = point ? { id: piece.id, point } : null;
    if (!existing) {
      setDraft(ids => [...ids.filter(id => id !== replaced?.piece.id), piece.id]);
    }
    setPlaced(next);
  }

  function localPoint(x: number, y: number) {
    const rect = space.current?.getBoundingClientRect();
    if (!rect || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return;
    if (christmas && rect.width && rect.height) {
      return { x: (x - rect.left) * size.width / rect.width, y: (y - rect.top) * size.height / rect.height };
    }
    return { x: x - rect.left, y: y - rect.top };
  }

  function begin(event: PointerEvent<HTMLButtonElement>, piece: PieceInstance) {
    if (event.button !== 0 || drag.current || clearTimer.current) return;
    setSwap(null);
    dragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = { x: event.clientX, y: event.clientY };
    drag.current = { start, piece, pointerId: event.pointerId };
  }

  function cancelDrag() {
    cursor.cancel();
    drag.current = null;
    setMovingPiece(null);
    tree.setNearest(null);
    setReplacingId(null);
  }

  function previewReplacement({ x, y }: Point) {
    const current = drag.current;
    if (!current) return;
    const point = localPoint(x, y);
    if (christmas) {
      tree.setNearest(point ? tree.closest(current.piece, point) : null);
      return;
    }
    if (!full || selected.includes(current.piece)) return;
    setReplacingId(point ? findReplacement(current.piece, point).replaced?.piece.id ?? null : null);
  }

  function move(event: PointerEvent) {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    const x = event.clientX, y = event.clientY;
    if (!dragged.current) {
      if (Math.hypot(x - current.start.x, y - current.start.y) < 5) return;
      dragged.current = true;
      setMovingPiece(current.piece);
    }
    cursor.move({ x, y }, previewReplacement);
  }

  function end(event: PointerEvent) {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    cancelDrag();
    if (!dragged.current) return;
    const point = localPoint(event.clientX, event.clientY);
    if (point) commit(current.piece, point);
  }

  const held = christmas ? movingPiece ?? swap : null;
  const shown = layout;
  const frame = view;

  return (
    <Screen className="deck-screen menu-scene" data-game-theme={theme.id}
      onPointerMove={move} onPointerUp={end} onPointerCancel={cancelDrag}
      onKeyDown={event => { if (event.key === "Escape") { cancelDrag(); setSwap(null); } }}>
      {christmas && <><WinterLandscape /><Snowman /><SantaSleigh /></>}
      <header className="builder-header">
        <BackButton disabled={saving} onClick={onCloseDeck} />
        <h1 className="menu-title">덱 구성</h1>
        <button className="menu-button menu-primary" disabled={saving || basicCount !== maxBase || !!clearingId} onClick={finishDeck}>
          <Check size={18} /> {saving ? "저장 중" : "완료"}
        </button>
      </header>
      {error && <p className="deck-save-error" role="alert">{error} 완료를 눌러 다시 시도하세요.</p>}
      <div className="builder-body" inert={saving}>
        <section className="builder-workspace">
          <div className="builder-toolbar">
            <h2>내 덱</h2>
            <span>기본 <b>{basicCount}/{maxBase}</b></span>
            <span>특수 <b>{specialCount}/{maxSpecial}</b></span>
            <button className="menu-button" disabled={!!clearingId || tree.intro} onClick={() => {
              setSwap(null);
              setPlaced([]);
              if (christmas) tree.randomize();
              else setDraft([
                ...shuffle(availableBaseIds).slice(0, maxBase),
                ...shuffle(stash.map(piece => piece.id)).slice(0, maxSpecial),
              ]);
            }}><Shuffle size={16} /> 랜덤 덱 구성</button>
          </div>
          <Space className="builder-space" ref={space} data-intro={tree.intro || undefined}>
            {christmas && <ChristmasTree intro={tree.intro} />}
            {held && tree.targets(held).map(target => (
              <button key={target.index} className="branch-target"
                aria-label={target.item ? blockName(target.item) + " 교체" : (target.index + 1) + "번 가지에 걸기"}
                data-nearest={target.index === tree.nearest || undefined}
                style={{ left: target.x, top: target.y }}
                onClick={() => { tree.hang(held, target.index); setSwap(null); }}>
                {target.item ? <ArrowLeftRight aria-hidden /> : <Plus aria-hidden />}
              </button>
            ))}
            {theme.tileStyle === "cat" && <CatPawDefinition id={pawId} />}
            {shown.map(({ piece, x, y }) => {
              if (christmas && !size.width) return null;
              const hanger = christmas ? ornament(piece, tree.slots.indexOf(piece.id), size.width, size.height) : null;
              const slot = hanger ?? { left: frame.x + x * frame.step, top: frame.y + y * frame.step, step: frame.step };
              const shape = <PieceShape piece={piece} cellSize={slot.step - 2} cellGap={2} />;
              return (
              <button key={piece.id} className="placed-block"
                data-new={christmas && tree.added === piece.id || undefined}
                data-clearing={clearingId === piece.id || undefined}
                ref={(element) => {
                  if (element) blockElements.current.set(piece.id, element);
                  else blockElements.current.delete(piece.id);
                }}
                aria-label={blockName(piece) + (swap ? " 교체" : " 덱에서 빼기")}
                style={{ left: slot.left, top: slot.top, ...(hanger && {
                  "--cord": `${hanger.cord}px`, "--hook": `${hanger.hook}px`,
                }) }}
                onClick={() => {
                  if (clearTimer.current) return;
                  if (!swap) return removeWithEffect(piece);
                  if (Boolean(swap.special) !== Boolean(piece.special)) return;
                  const [row, col] = piece.cells[0];
                  if (christmas) tree.hang(swap, tree.slots.indexOf(piece.id));
                  else commit(swap, { x: view.x + (x + col + 0.5) * view.step, y: view.y + (y + row + 0.5) * view.step });
                  setSwap(null);
                }}>
                {hanger ? (
                  <>
                    <BranchKnot />
                    <span className="pendant">{shape}</span>
                  </>
                ) : shape}
                {clearingId === piece.id && <DeckClearEffect piece={piece} />}
                {theme.tileStyle === "cat" && (
                  <span className="deck-cat-preview" aria-hidden="true" style={{
                    gridTemplateColumns: `repeat(${pieceBounds(piece).cols}, 1fr)`,
                    gridTemplateRows: `repeat(${pieceBounds(piece).rows}, 1fr)`,
                  }}>
                    {piece.cells.map(([row, col]) => (
                      <svg className="cat-clear-preview-paw" key={`${row}-${col}`} viewBox="0 0 100 100" style={{ gridRow: row + 1, gridColumn: col + 1 }}>
                        <use href={`#${pawId}`} />
                      </svg>
                    ))}
                  </span>
                )}
                {!movingPiece && (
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
        <section className="builder-library" ref={library}>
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
                  data-replaced={replacingId === piece.id || undefined}
                  aria-label={blockName(piece) + (active ? " 덱에서 빼기" : " 덱에 넣기")}
                  onPointerDown={event => begin(event, piece)}
                  onLostPointerCapture={cancelDrag}
                  disabled={!!clearingId || tree.intro}
                  onClick={event => {
                    if (event.detail && dragged.current) return;
                    if (active) remove(piece);
                    else if (christmas || full) setSwap(piece);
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
      {movingPiece && <div className="builder-drag" aria-hidden="true"
        ref={cursor.bind}>
        <PieceShape piece={movingPiece} cellSize={christmas ? 16 : view.step - 2} cellGap={2} />
      </div>}
    </Screen>
  );
}
