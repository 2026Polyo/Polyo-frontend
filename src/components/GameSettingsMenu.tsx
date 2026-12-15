import { CloseButton } from "./MenuControls";
import { Home, LogOut, Settings } from "lucide-react";
import type { ReactNode } from "react";

interface GameSettingsMenuProps {
  open: boolean;
  onClose: () => void;
  onGoHome: () => void;
  onQuit: () => void;
  onToggle: () => void;
  status?: ReactNode;
}

function GameSettingsMenu({
  open,
  onClose,
  onGoHome,
  onQuit,
  onToggle,
  status,
}: GameSettingsMenuProps) {
  return (
    <>
      <div className="game-settings">
        <button
          aria-expanded={open}
          aria-label="설정"
          className="game-settings-button"
          onClick={onToggle}
          type="button"
        >
          <Settings size={22} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div
          className="game-settings-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
          onClick={onClose}
        >
          <section
            className="game-settings-menu"
            onClick={(event) => event.stopPropagation()}
          >
            <CloseButton className="settings-close" onClick={onClose} />
            <strong id="settings-title" className="game-settings-title">
              설정
            </strong>
            {status}
            <button
              className="game-settings-menu-button game-danger"
              onClick={onQuit}
              type="button"
            >
              <LogOut size={18} aria-hidden="true" />
              <span>그만하기</span>
            </button>
            <button
              className="game-settings-menu-button"
              onClick={onGoHome}
              type="button"
            >
              <Home size={18} aria-hidden="true" />
              <span>메인으로</span>
            </button>
          </section>
        </div>
      )}
    </>
  );
}

export default GameSettingsMenu;
