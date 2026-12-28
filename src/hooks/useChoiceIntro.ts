import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { CHOICE_INTRO_MS } from "../constants/config";

const introStyle = {
  "--choice-intro": `${CHOICE_INTRO_MS}ms`,
} as CSSProperties;

export function useChoiceIntro<T>(onChoose: (choice: T) => void) {
  const [ready, setReady] = useState(false);
  const pressed = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), CHOICE_INTRO_MS);
    return () => window.clearTimeout(timer);
  }, []);

  function cardProps(choice: T) {
    return {
      disabled: !ready,
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        pressed.current =
          ready && event.isPrimary && event.button === 0 ? event.currentTarget : null;
      },
      onPointerCancel() {
        pressed.current = null;
      },
      onClick(event: MouseEvent<HTMLButtonElement>) {
        // A press started on the board or during the intro must never commit
        // on release. Keyboard and assistive clicks have no pointer press.
        const valid = event.detail === 0 || pressed.current === event.currentTarget;
        pressed.current = null;
        if (ready && valid) onChoose(choice);
      },
    };
  }

  return { introStyle, cardProps };
}
