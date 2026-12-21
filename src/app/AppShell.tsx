import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGameSession } from "../hooks/useGameSession";
import {
  clearActiveRoom,
  loadActiveRoom,
  matchRoomApi,
  saveActiveRoom,
  type MatchRoomDetails,
} from "../features/multi";
import { ThemeScope } from "../components/theme";
import { getGameTheme, type GameThemeId } from "../features/themes";
import { useShopAccount } from "../hooks/shop";
import { useGiftPreview } from "../hooks/shop/useGiftPreview";
import { AppRouter } from "../router";
import { clearAuth, type AuthUser } from "../api";

const PRACTICE_DISCOVERY_KEY = "polyo.practice.discovered";
/** Starts downloading the home screen code; safe to call more than once. */
export const preloadHomeRouter = () => import("../router/HomeRouter");
const DeckScreen = lazy(() => import("../screens/DeckScreen"));
const HomeRouter = lazy(preloadHomeRouter);
const MatchGameScreen = lazy(() =>
  import("../screens/multi").then(({ MatchGameScreen: Screen }) => ({
    default: Screen,
  })),
);

interface AppShellProps {
  user: AuthUser;
  onUserChange: (user: AuthUser) => void;
}

export default function AppShell({ user, onUserChange }: AppShellProps) {
  const navigate = useNavigate();
  const [practice, setPractice] = useState<{ firstVisit: boolean } | null>(
    null,
  );
  const discoveredPractice = useRef(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [devPreviewThemeId, setDevPreviewThemeId] =
    useState<GameThemeId | null>(null);
  const serverAccount = useShopAccount(user.id);
  const shopAccount = useGiftPreview(serverAccount, user.id);
  const equippedThemeId = getGameTheme(shopAccount.account?.equippedThemeId).id;
  const activeThemeId = devPreviewThemeId ?? equippedThemeId;
  const { gamePhase, playScreenProps, startScreenProps } = useGameSession(
    true,
    activeThemeId,
    user.id,
    () => void shopAccount.refresh(),
  );
  const [multiplayerView, setMultiplayerView] = useState<
    "home" | "lobby" | "create"
  >("home");
  // Restored after a refresh, so a running match picks up where it was instead of being abandoned.
  const [activeRoom, setActiveRoom] = useState<MatchRoomDetails | null>(() =>
    loadActiveRoom(user.id),
  );
  const restoreRoomFocus = useRef<string | null>(null);

  useEffect(() => {
    if (gamePhase === "start") setDevPreviewThemeId(null);
  }, [gamePhase]);

  useEffect(() => {
    if (restoreRoomFocus.current) {
      document.getElementById(restoreRoomFocus.current)?.focus();
      restoreRoomFocus.current = null;
    }
  }, [multiplayerView, practice]);

  function enterRoom(room: MatchRoomDetails) {
    saveActiveRoom(user.id, room);
    setActiveRoom(room);
  }

  if (activeRoom) {
    return (
      <Suspense fallback={null}>
        <ThemeScope themeId={getGameTheme(serverAccount.account?.equippedThemeId).id}>
          <MatchGameScreen
            onExit={() => {
              clearActiveRoom();
              setActiveRoom(null);
              setMultiplayerView("lobby");
              navigate("/multi");
            }}
            room={activeRoom}
            user={user}
          />
        </ThemeScope>
      </Suspense>
    );
  }

  function openPractice() {
    let firstVisit = !discoveredPractice.current;
    try {
      firstVisit &&= localStorage.getItem(PRACTICE_DISCOVERY_KEY) !== "true";
      if (firstVisit) localStorage.setItem(PRACTICE_DISCOVERY_KEY, "true");
    } catch {
      // The current session still remembers the discovery if browser storage is unavailable.
    }
    discoveredPractice.current = true;
    setPractice({ firstVisit });
  }

  const homeRoute = (
    <HomeRouter
      giftReady={shopAccount.account?.christmasGiftReady}
      gamePhase={gamePhase}
      playScreenProps={playScreenProps}
      startScreenProps={startScreenProps}
      activeThemeId={activeThemeId}
      practice={practice}
      profileOpen={profileOpen}
      user={user}
      restoreRoomFocus={restoreRoomFocus}
      onSetPractice={setPractice}
      onSetProfileOpen={setProfileOpen}
      onUserChange={onUserChange}
      onOpenMultiplayer={() => {
        setMultiplayerView("lobby");
        navigate("/multi");
      }}
      onOpenRanking={() => navigate("/ranking")}
      onOpenShop={() => {
        void shopAccount.refresh();
        navigate("/shop");
      }}
      onOpenPractice={openPractice}
      onLogout={() => {
        clearActiveRoom();
        // Clears the stored login and fires AUTH_EXPIRED_EVENT, whose handler signs the user out.
        clearAuth();
      }}
    />
  );

  return (
    <AppRouter
      ranking={{
        currentUserId: user.id,
        themeId: activeThemeId,
        user,
        onUserChange,
      }}
      multi={{
        themeId: activeThemeId,
        view: multiplayerView === "home" ? "lobby" : multiplayerView,
        restoreRoomFocus,
        matchRoomApi,
        onEnterRoom: enterRoom,
        onSetView: (view) => {
          setMultiplayerView(view);
          if (view === "home") navigate("/");
        },
      }}
      shop={{
        themeId: equippedThemeId,
        wallet: shopAccount,
        onGoHome: () => navigate("/"),
        onDevPreview: import.meta.env.DEV
          ? (themeId) => {
              setDevPreviewThemeId(themeId);
              navigate("/");
            }
          : undefined,
      }}
      deck={
        <ThemeScope themeId={activeThemeId}>
          <DeckScreen key={activeThemeId + user.id} {...startScreenProps} userId={user.id} />
        </ThemeScope>
      }
      home={homeRoute}
    />
  );
}
