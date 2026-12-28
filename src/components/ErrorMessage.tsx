import { useEffect, useRef } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import type { ReportedError } from "../utils/reportedError";

interface ErrorMessageProps {
  error: ReportedError;
  className?: string;
}

export default function ErrorMessage({ error, className }: ErrorMessageProps) {
  const messageRef = useRef<HTMLParagraphElement>(null);
  const { message, repeats } = error;
  const lastRepeat = useRef(repeats);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const repeated = repeats > lastRepeat.current;
    lastRepeat.current = repeats;
    if (!repeated || reducedMotion) return;

    const shake = messageRef.current?.animate(
      [0, -4, 4, -2, 2, 0].map((offset) => ({ translate: `${offset}px` })),
      { duration: 240, easing: "ease-out" },
    );
    return () => shake?.cancel();
  }, [message, repeats, reducedMotion]);

  return (
    <p
      className={className ? `error-message ${className}` : "error-message"}
      ref={messageRef}
      role="alert"
    >
      {message}
    </p>
  );
}
