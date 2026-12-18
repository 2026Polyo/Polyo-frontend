import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthScreen from "../components/AuthScreen";
import ErrorMessage from "../components/ErrorMessage";
import { useReportedError } from "../hooks/useReportedError";
import {
  AUTH_EXPIRED_EVENT,
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  AuthRequestError,
  clearAuth,
  getCurrentUser,
  type AuthUser,
} from "../api";
import AppShell, { preloadHomeRouter } from "./AppShell";

export default function AuthGate() {
  const navigate = useNavigate();
  const [authChecking, setAuthChecking] = useState(true);
  const [authCheckError, setAuthCheckError] = useReportedError();
  const [authRetry, setAuthRetry] = useState(0);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let active = true;
    function handleAuthExpired() {
      setUser(null);
      setAuthCheckError(null);
      navigate("/");
    }

    function handleStorage(event: StorageEvent) {
      if (event.key !== AUTH_TOKEN_KEY || event.oldValue === event.newValue) return;
      if (!event.newValue) {
        handleAuthExpired();
      } else {
        setUser(null);
        setAuthCheckError(null);
        setAuthChecking(true);
        setAuthRetry((current) => current + 1);
      }
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    window.addEventListener("storage", handleStorage);
    const cleanupAuthListeners = () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
      window.removeEventListener("storage", handleStorage);
    };

    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setAuthCheckError(null);
      setAuthChecking(false);
      return cleanupAuthListeners;
    }

    // Fetch the home screen code alongside the session check instead of after it.
    void preloadHomeRouter().catch(() => undefined);
    void getCurrentUser()
      .then((currentUser) => {
        if (!active || token !== localStorage.getItem(AUTH_TOKEN_KEY)) return;
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(currentUser));
        setUser(currentUser);
        setAuthCheckError(null);
      })
      .catch((error: unknown) => {
        if (!active || token !== localStorage.getItem(AUTH_TOKEN_KEY)) return;
        if (error instanceof AuthRequestError && error.status === 401) {
          setAuthCheckError(null);
          clearAuth();
          return;
        }
        setAuthCheckError(
          "로그인 상태를 확인할 수 없습니다. 서버 연결을 확인한 뒤 다시 시도해주세요.",
        );
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return cleanupAuthListeners;
  }, [authRetry, navigate, setAuthCheckError]);

  if (authCheckError) {
    return (
      <main className="app-shell auth-shell">
        <section className="auth-session-error">
          <ErrorMessage className="error-message-on-background" error={authCheckError} />
          <button
            className="auth-submit menu-button menu-primary"
            disabled={authChecking}
            type="button"
            onClick={() => {
              setAuthChecking(true);
              setAuthRetry((current) => current + 1);
            }}
          >
            다시 시도
          </button>
        </section>
      </main>
    );
  }
  if (authChecking) return null;
  if (!user) return <AuthScreen onAuthenticated={setUser} />;

  return <AppShell key={user.id} user={user} onUserChange={setUser} />;
}
