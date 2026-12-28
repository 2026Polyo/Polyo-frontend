import { useEffect, useRef, useState } from "react";
import "../styles/ScoreBoard.css";
import { Trophy } from "lucide-react";

interface ScoreBoardProps {
  /** Omitted in a match, where there is no personal best to show. */
  best?: number;
  score: number;
  /** Points the selected piece would add at the previewed spot (null when not previewing). */
  previewGain?: number | null;
}

function ScoreBoard({ best, score, previewGain }: ScoreBoardProps) {
  const [displayedScore, setDisplayedScore] = useState<number>(score);
  const [isCounting, setIsCounting] = useState<boolean>(false);
  const displayedScoreRef = useRef<number>(score);
  // Keep the last positive gain value so the span retains a number while fading out.
  const lastPositiveGainRef = useRef<number>(0);
  const showPreview = previewGain != null && previewGain > 0;
  if (showPreview) lastPositiveGainRef.current = previewGain;

  useEffect(() => {
    displayedScoreRef.current = displayedScore;
  }, [displayedScore]);

  useEffect(() => {
    let timerId: number | undefined;
    let currentScore = displayedScoreRef.current;

    if (score <= currentScore) {
      displayedScoreRef.current = score;
      setDisplayedScore(score);
      setIsCounting(false);
      return undefined;
    }

    setIsCounting(true);
    // Scale the increment so large score jumps finish in roughly the same time
    // (~30 ticks) instead of crawling up one point at a time.
    const step = Math.max(1, Math.ceil((score - currentScore) / 30));
    timerId = window.setInterval(() => {
      currentScore = Math.min(score, currentScore + step);
      displayedScoreRef.current = currentScore;
      setDisplayedScore(currentScore);

      if (currentScore >= score) {
        window.clearInterval(timerId);
        setIsCounting(false);
      }
    }, 50);

    return () => window.clearInterval(timerId);
  }, [score]);

  return (
    <>
      {best !== undefined && (
        <div className="best-score-badge" aria-label={`최고 점수 ${best}`}>
          <Trophy size={20} aria-hidden="true" />
          <strong>{best.toLocaleString("ko-KR")}</strong>
        </div>
      )}
      <div className="score-row" aria-label="현재 점수">
        <div
          className={`score-box${showPreview ? " has-preview" : ""}`}
          // Characters on the line (score, plus "+gain" while previewing) so narrow screens can
          // shrink the font to keep both values on one line without overlapping or clipping.
          style={
            {
              "--score-chars":
                displayedScore.toLocaleString("ko-KR").length +
                (showPreview
                  ? lastPositiveGainRef.current.toLocaleString("ko-KR").length + 1
                  : 0),
            } as React.CSSProperties
          }
        >
          <strong className={isCounting ? "is-counting" : ""}>
            {displayedScore.toLocaleString("ko-KR")}
          </strong>
          <span
            className={`score-preview-gain${showPreview ? " is-visible" : ""}`}
            aria-hidden={showPreview ? undefined : "true"}
            aria-label={
              showPreview
                ? `배치 시 +${lastPositiveGainRef.current}점`
                : undefined
            }
          >
            +{lastPositiveGainRef.current.toLocaleString("ko-KR")}
          </span>
        </div>
      </div>
    </>
  );
}

export default ScoreBoard;
