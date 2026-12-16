import { ArrowRight, LockKeyhole, Sparkles, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  login,
  signup,
  type AuthUser,
} from "../api";
import { getNicknameLengthError } from "../utils/nickname";
import { reportError, type ReportedError } from "../utils/reportedError";
import ErrorMessage from "./ErrorMessage";

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [isSignup, setIsSignup] = useState(false);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [message, setMessage] = useState<ReportedError | { success: true } | null>(null);
  const [loading, setLoading] = useState(false);

  function changeMode(nextSignup: boolean) {
    if (nextSignup === isSignup) return;
    setIsSignup(nextSignup);
    setMessage(null);
  }

  function showError(text: string) {
    setMessage((current) =>
      reportError(current && "message" in current ? current : null, text),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    if (!loginId.trim() || !password || (isSignup && !nickname.trim())) {
      showError("필수 항목을 모두 입력해주세요.");
      return;
    }
    if (isSignup) {
      const nicknameError = getNicknameLengthError(nickname);
      if (nicknameError) {
        showError(nicknameError);
        return;
      }
    }
    setLoading(true);
    try {
      if (isSignup) {
        await signup(loginId.trim(), password, nickname.trim());
        setIsSignup(false);
        setPassword("");
        setMessage({ success: true });
      } else {
        const result = await login(loginId.trim(), password);
        localStorage.setItem(AUTH_TOKEN_KEY, result.accessToken);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(result.user));
        onAuthenticated(result.user);
      }
    } catch (error) {
      showError(error instanceof Error ? error.message : "요청을 처리하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell auth-shell">
      <section className="auth-layout" aria-label="Polyomino 인증">
        <div className="auth-intro">
          <div className="auth-block-logo" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
          <p className="auth-kicker">
            <Sparkles size={16} /> BLOCK BY BLOCK
          </p>
          <h1 className="menu-title">Polyo</h1>
          <p className="auth-tagline">
            {isSignup ? "나만의 블록 플레이를" : "당신만의 블록 플레이를"}{" "}
            <br />
            {isSignup ? "시작해 보세요." : "다시 이어가세요."}
          </p>
        </div>
        <div className="auth-card">
          <div className="auth-tabs">
            <button
              className={!isSignup ? "active" : ""}
              onClick={() => changeMode(false)}
              type="button"
            >
              로그인
            </button>
            <button
              className={isSignup ? "active" : ""}
              onClick={() => changeMode(true)}
              type="button"
            >
              회원가입
            </button>
          </div>
          <form className="auth-form" onSubmit={submit}>
            <div>
              <div
                className={`auth-nickname${isSignup ? " is-expanded" : ""}`}
                inert={!isSignup}
              >
                <div className="auth-nickname-content">
                  <label>
                    <span>닉네임</span>
                    <div className="auth-input">
                      <UserRound size={18} />
                      <input
                        autoComplete="nickname"
                        disabled={!isSignup}
                        onChange={(e) => setNickname(e.target.value)}
                        placeholder="플레이어 이름"
                        value={nickname}
                      />
                    </div>
                  </label>
                </div>
              </div>
              <label>
                <span>아이디</span>
                <div className="auth-input">
                  <UserRound size={18} />
                  <input
                    autoComplete={isSignup ? "username" : "off"}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="아이디를 입력하세요"
                    value={loginId}
                  />
                </div>
              </label>
            </div>
            <label>
              <span>비밀번호</span>
              <div className="auth-input">
                <LockKeyhole size={18} />
                <input
                  autoComplete={isSignup ? "new-password" : "off"}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="비밀번호를 입력하세요"
                  type="password"
                  value={password}
                />
              </div>
            </label>
            {message && (
              "success" in message ? (
                <p className="auth-success" role="status">가입이 완료되었습니다. 로그인해주세요.</p>
              ) : (
                <ErrorMessage error={message} />
              )
            )}
            <button className="auth-submit menu-button menu-primary" disabled={loading} type="submit">
              {loading
                ? "잠시만요..."
                : isSignup
                  ? "회원가입 완료"
                  : "게임 시작하기"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>
          <p className="auth-footer">
            {isSignup ? "이미 계정이 있나요?" : "처음 오셨나요?"}{" "}
            <button onClick={() => changeMode(!isSignup)} type="button">
              {isSignup ? "로그인하기" : "계정 만들기"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}

export default AuthScreen;
