import { ArrowLeft, RefreshCw, X } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

type ControlProps = ButtonHTMLAttributes<HTMLButtonElement>;

export function BackButton({ className = "", ...props }: ControlProps) {
  return (
    <button type="button" className={`menu-button menu-back ${className}`} {...props}>
      <ArrowLeft size={18} aria-hidden="true" /> 메인으로
    </button>
  );
}

export function RefreshButton({ disabled, ...props }: ControlProps) {
  return (
    <button type="button" className="menu-button menu-icon" disabled={disabled} {...props}>
      <RefreshCw size={18} aria-hidden="true" className={disabled ? "is-spinning" : undefined} />
    </button>
  );
}

export function CloseButton({ className = "", ...props }: ControlProps) {
  return (
    <button type="button" aria-label="닫기" className={`menu-button menu-icon ${className}`} {...props}>
      <X size={20} aria-hidden="true" />
    </button>
  );
}
