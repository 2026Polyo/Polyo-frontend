import type { GameRewardSession } from "../features/gameReward";
import { useGameReward } from "../hooks/useGameReward";
import CoinReward, { type CoinRewardProps } from "./CoinReward";
import ErrorMessage from "./ErrorMessage";

interface GameRewardStatusProps extends Omit<CoinRewardProps, "amount"> {
  session: GameRewardSession;
  showStatus?: boolean;
}

export default function GameRewardStatus({
  session,
  showStatus = false,
  ...displayProps
}: GameRewardStatusProps) {
  const { state, retry } = useGameReward(session);

  if (state.status === "success")
    return <CoinReward amount={state.reward.earnedCoin} {...displayProps} />;
  if (!showStatus) return null;
  if (state.status === "ineligible") return null;
  const error = state.status === "pending" ? state.previousError : state;
  if (error?.status !== "error")
    return <p role="status">코인 보상을 확인하는 중입니다.</p>;
  return (
    <div>
      <ErrorMessage error={error} />
      {error.retryable && (
        <button
          type="button"
          className="secondary-action"
          disabled={state.status === "pending"}
          onClick={() => void retry()}
        >
          보상 다시 확인
        </button>
      )}
    </div>
  );
}
