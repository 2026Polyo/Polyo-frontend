import { useEffect, useRef } from "react";
import { CloseButton } from "../MenuControls";
import { Coins } from "lucide-react";
import type { KeyboardEvent, MouseEvent } from "react";
import { DEFAULT_THEME_ID, type ShopTheme } from "../../features/shop";
import { getThemePresentation } from "../../features/themePresentation";
import ErrorMessage from "../ErrorMessage";
import {
  getGameTheme,
  type GameThemeId,
} from "../../features/themes";
import { ThemePreview } from "../theme";
import type { ShopAccountState } from "../../hooks/shop";

interface ShopThemeDialogProps {
  theme: ShopTheme | null;
  wallet: ShopAccountState;
  onPurchased: (id: string) => void;
  onClose: () => void;
  onDevPreview?: (themeId: GameThemeId) => void;
}

export default function ShopThemeDialog({
  theme,
  wallet,
  onPurchased,
  onClose,
  onDevPreview,
}: ShopThemeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backquoteHeld = useRef(false);
  const description = theme && getThemePresentation(theme.themeId).description;
  const classic = theme?.themeId === DEFAULT_THEME_ID;
  const equipped = !!theme && wallet.account?.equippedThemeId === theme.themeId;
  const owned = classic || equipped || (!!theme && wallet.account?.ownedThemeIds.includes(theme.themeId));
  const insufficient =
    !!theme && !!wallet.account && wallet.account.coin < theme.price;

  useEffect(() => {
    if (theme && !dialogRef.current?.open) dialogRef.current?.showModal();
  }, [theme]);

  useEffect(() => {
    if (!import.meta.env.DEV || !theme) return;

    function resetShortcut() {
      backquoteHeld.current = false;
    }

    function releaseKey(event: globalThis.KeyboardEvent) {
      if (event.code === "Backquote" || !event.ctrlKey) resetShortcut();
    }

    window.addEventListener("keyup", releaseKey);
    window.addEventListener("blur", resetShortcut);
    return () => {
      window.removeEventListener("keyup", releaseKey);
      window.removeEventListener("blur", resetShortcut);
      resetShortcut();
    };
  }, [theme]);

  function handleDevPreviewKey(event: KeyboardEvent<HTMLDialogElement>) {
    if (
      !import.meta.env.DEV ||
      !theme ||
      !onDevPreview ||
      !event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey ||
      event.repeat ||
      event.nativeEvent.isComposing
    )
      return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, textarea, select, [contenteditable]")
    )
      return;

    if (event.code === "Backquote") {
      backquoteHeld.current = true;
      event.preventDefault();
      return;
    }
    if (event.code !== "KeyP" || !backquoteHeld.current) return;

    event.preventDefault();
    const previewTheme = getGameTheme(theme.themeId);
    if (previewTheme.id === theme.themeId) onDevPreview(previewTheme.id);
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) closeDialog();
  }

  return (
    <dialog
      ref={dialogRef}
      className="shop-dialog"
      aria-labelledby="shop-detail-title"
      onClose={onClose}
      onCancel={(event) => { if (wallet.pending) event.preventDefault(); }}
      onClick={wallet.pending ? undefined : closeOnBackdrop}
      onKeyDown={
        import.meta.env.DEV && onDevPreview ? handleDevPreviewKey : undefined
      }
    >
      {theme && (
        <>
          <CloseButton className="shop-dialog-close" aria-label="상세 닫기" disabled={wallet.pending} onClick={closeDialog} />
          <ThemePreview themeId={theme.themeId} />
          <div className="shop-detail-body">
            <h2 id="shop-detail-title">{theme.name}</h2>
            {description && <p>{description}</p>}
            {!classic && theme.themeId !== "theme_christmas" && <strong className="shop-detail-price">
              <Coins size={21} /> {theme.price.toLocaleString("ko-KR")} 코인
            </strong>}
            {owned ? (
              <button
                className="shop-purchase"
                type="button"
                disabled={wallet.pending || !wallet.account || (classic && equipped)}
                aria-pressed={equipped}
                onClick={() =>
                  void wallet.equip(equipped ? DEFAULT_THEME_ID : theme.themeId)
                }
              >
                {classic && equipped ? "장착 완료" : equipped ? "장착 취소" : "보유 테마 장착"}
              </button>
            ) : (
              <button
                className="shop-purchase"
                type="button"
                disabled={wallet.pending || !wallet.account || insufficient}
                onClick={async () => {
                  if (await wallet.purchase(theme.themeId)) {
                    onPurchased(theme.themeId);
                    closeDialog();
                  }
                }}
              >
                {wallet.pending
                  ? "확인 중…"
                  : insufficient
                    ? "코인 부족"
                    : "구매하기"}
              </button>
            )}
            {wallet.error && (
              <div className="shop-error-actions">
                <ErrorMessage error={wallet.error} />
                <button
                  type="button"
                  className="secondary-action"
                  disabled={wallet.pending}
                  onClick={() => void wallet.refresh()}
                >
                  보유 정보 다시 조회
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
