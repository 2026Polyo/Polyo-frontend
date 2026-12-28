import { useCallback, useLayoutEffect, useRef } from "react";
import type { PointerPoint } from "../types";

// Keep pointer coordinates off the React render path. Only the newest sample
// needs a hit test and a transform before the browser paints.
export function useDragPosition(center = false) {
  const element = useRef<HTMLDivElement | null>(null);
  const frame = useRef<number | null>(null);
  const latest = useRef<PointerPoint | null>(null);
  const hitTest = useRef<((point: PointerPoint) => void) | undefined>(undefined);

  const paint = useCallback((point: PointerPoint) => {
    if (!element.current) return;
    const offset = center ? " translate(-50%, -50%)" : "";
    element.current.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)${offset}`;
  }, [center]);

  const bind = useCallback((node: HTMLDivElement | null) => {
    element.current = node;
    if (node && latest.current) paint(latest.current);
  }, [paint]);

  const cancel = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    hitTest.current = undefined;
  }, []);
  useLayoutEffect(() => cancel, [cancel]);

  const move = useCallback((point: PointerPoint, onFrame?: (point: PointerPoint) => void) => {
    latest.current = point;
    hitTest.current = onFrame;
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const current = latest.current!;
      hitTest.current?.(current);
      paint(current);
    });
  }, [paint]);

  return { bind, move, cancel };
}
