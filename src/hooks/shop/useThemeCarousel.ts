import { useEffect, useRef, useState, type PointerEvent } from "react";

interface Drag {
  id: number;
  start: number;
  origin: number;
  pitch: number;
  lastX: number;
  time: number;
  velocity: number;
}

// Slow down near each whole slot, then let the next card slide into place.
function withDetents(position: number) {
  return position - 0.1 * Math.sin(2 * Math.PI * position);
}

export function useThemeCarousel(count: number, initial = 0) {
  const [position, setPosition] = useState(initial);
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);
  const suppressClick = useRef(false);
  const center = Math.round(position);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function settle(target: number) {
    cancelAnimationFrame(frame.current);
    const delta = target - position;
    if (!delta || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPosition(target);
      return;
    }
    const start = performance.now();
    const duration = 200 + Math.min(Math.abs(delta), 3) * 100;
    function animate(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      setPosition(position + delta * (1 - (1 - t) ** 2));
      if (t < 1) frame.current = requestAnimationFrame(animate);
    }
    frame.current = requestAnimationFrame(animate);
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    suppressClick.current = false;
    if (count < 2) return;
    cancelAnimationFrame(frame.current);
    drag.current = {
      id: event.pointerId,
      start: event.clientX,
      origin: position,
      pitch: Math.min(220, event.currentTarget.clientWidth * 0.36),
      lastX: event.clientX,
      time: event.timeStamp,
      velocity: 0,
    };
  }

  function update(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = d.start - event.clientX;
    if (!suppressClick.current && Math.abs(dx) <= 6) return;
    if (!suppressClick.current) {
      // Capture on the persistent track before the pressed card is recycled.
      event.currentTarget.setPointerCapture(event.pointerId);
      suppressClick.current = true;
    }
    const elapsed = Math.max(1, event.timeStamp - d.time);
    const speed = (d.lastX - event.clientX) / elapsed;
    d.velocity = elapsed > 90 ? speed : d.velocity * 0.55 + speed * 0.45;
    d.time = event.timeStamp;
    d.lastX = event.clientX;
    setPosition(d.origin + dx / d.pitch);
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    if (event.type === "lostpointercapture" && event.target !== event.currentTarget) return;
    drag.current = null;
    if (event.type !== "pointerup" || !suppressClick.current) {
      settle(center);
      return;
    }
    const distance = (d.start - event.clientX) / d.pitch;
    const speed = event.timeStamp - d.time < 85 ? d.velocity : 0;
    const limit = Math.max(0, Math.min(count - 1 - Math.abs(distance), 2));
    const coast = Math.max(-limit, Math.min(limit, speed * 100 / d.pitch));
    settle(Math.round(d.origin + distance + coast));
  }

  return {
    center,
    position: withDetents(position),
    suppressClick,
    move: (step: number) => { if (count > 1 && !drag.current) settle(center + step); },
    handlers: {
      onPointerDown: begin,
      onPointerMove: update,
      onPointerUp: finish,
      onPointerCancel: finish,
      onLostPointerCapture: finish,
    },
  };
}
