import { useEffect, useState } from "react";
import type { ShopAccountState } from "./useShopAccount";

const christmas = "theme_christmas";
// Keep replay requests separate from saved ornaments and consume only on deck entry.
export const treeIntroPreviews = import.meta.env.DEV ? new Set<string>() : undefined;

function usePreview(wallet: ShopAccountState, userId: string): ShopAccountState {
  const [preview, setPreview] = useState<{ user: string; opened: boolean } | null>(null);

  useEffect(() => {
    function replay(event: KeyboardEvent) {
      if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey ||
          event.code !== "KeyG" || event.repeat || event.isComposing) return;
      if (!document.querySelector(".start-screen:not([inert])") ||
          document.querySelector('dialog[open], [role="dialog"], .start-dialog-backdrop') ||
          (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]"))) return;
      event.preventDefault();
      treeIntroPreviews?.add(userId);
      setPreview({ user: userId, opened: false });
    }
    window.addEventListener("keydown", replay);
    return () => window.removeEventListener("keydown", replay);
  }, [userId]);

  const account = wallet.account;
  if (!account || preview?.user !== userId) return wallet;
  const owned = account.ownedThemeIds.filter(id => id !== christmas);
  const previous = account.equippedThemeId === christmas ? "theme_classic" : account.equippedThemeId;
  return {
    ...wallet,
    account: {
      ...account,
      christmasGiftReady: !preview.opened,
      equippedThemeId: preview.opened ? christmas : previous,
      ownedThemeIds: preview.opened ? [...owned, christmas] : owned,
    },
    equip: async id => {
      if (id === christmas) {
        setPreview({ user: userId, opened: true });
        return true;
      }
      const success = await wallet.equip(id);
      if (success) setPreview(null);
      return success;
    },
  };
}

// Keep the shortcut and simulated gift out of production bundles.
export const useGiftPreview: typeof usePreview = import.meta.env.DEV
  ? usePreview
  : wallet => wallet;
