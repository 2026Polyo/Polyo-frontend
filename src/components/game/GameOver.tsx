import { Home, RotateCcw } from "lucide-react";
import "../../styles/GameOver.css";
import type { CSSProperties, ReactNode } from "react";

interface GameOverProps {
  rewardContent?: ReactNode;
  best: number;
  onGoHome: () => void;
  onRestart: () => void;
  score: number;
}

function GameOver({
  best,
  onGoHome,
  onRestart,
  score,
  rewardContent,
}: GameOverProps) {
  const formattedScore = score.toLocaleString("ko-KR");
  return (
    <div
      className="game-over"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-over-title"
    >
      <div className="game-over-score" aria-label="최종 점수">
        <span>점수</span>
        <strong style={{ "--digits": Math.max(9, formattedScore.length) } as CSSProperties}>
          {formattedScore}
        </strong>
      </div>
      <h2 id="game-over-title">게임 종료</h2>
      <div className="game-over-best" aria-label="최고 점수">
        <span>최고 점수</span>
        <strong>{best.toLocaleString("ko-KR")}</strong>
      </div>
      <div className="game-over-actions">
        {rewardContent}
        <button className="primary-action" onClick={onRestart} type="button">
          <RotateCcw size={18} aria-hidden="true" />
          다시 하기
        </button>
        <button className="secondary-action" onClick={onGoHome} type="button">
          <Home size={18} aria-hidden="true" />
          메인으로
        </button>
      </div>
    </div>
  );
}

export default GameOver;
