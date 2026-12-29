import { SantaSleigh } from "../../components/SantaSleigh";
import { Trophy } from "lucide-react";
import { BackButton } from "../../components/MenuControls";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchRanking, type RankingEntry, type RankingType } from "../../api";
import medalBronze from "../../asset/medal-bronze.svg";
import medalGold from "../../asset/medal-gold.svg";
import medalSilver from "../../asset/medal-silver.svg";
import type { GameThemeId } from "../../features/themes";
import ErrorMessage from "../../components/ErrorMessage";
import { reportError, type ReportedError } from "../../utils/reportedError";

interface RankingScreenProps {
  onBack: () => void;
  currentUserId: string;
  onSelectProfile: (userId: string) => void;
  themeId: GameThemeId;
}

const CATEGORIES: { type: RankingType; label: string }[] = [
  { type: "normal", label: "일반모드" },
  { type: "hard", label: "하드모드" },
  { type: "trophy", label: "트로피" },
];

const MEDAL_ASSETS = {
  1: { alt: "금메달", src: medalGold },
  2: { alt: "은메달", src: medalSilver },
  3: { alt: "동메달", src: medalBronze },
} as const;

// Slots stay on screen even when no player holds the rank yet.
const PODIUM_RANKS = [2, 1, 3] as const;
const LIST_RANKS = [4, 5, 6, 7, 8, 9, 10] as const;

function RankingScreen({
  onBack,
  currentUserId,
  onSelectProfile,
  themeId,
}: RankingScreenProps) {
  const [activeType, setActiveType] = useState<RankingType>("normal");
  const [rankings, setRankings] = useState<RankingEntry[]>([]);
  const [myRanking, setMyRanking] = useState<RankingEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<(ReportedError & { type: RankingType }) | null>(null);
  const latestRequest = useRef(0);
  const visibleError = error?.type === activeType ? error : null;

  const loadRanking = useCallback(async (type: RankingType) => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchRanking(type, currentUserId);
      if (request !== latestRequest.current) return;
      setRankings(result.rankings);
      setMyRanking(result.myRanking);
      setError(null);
    } catch (requestError) {
      if (request !== latestRequest.current) return;
      setRankings([]);
      setMyRanking(null);
      const message = requestError instanceof Error
          ? requestError.message
          : "랭킹을 불러오지 못했습니다.";
      setError((previous) => ({
        ...reportError(previous?.type === type ? previous : null, message),
        type,
      }));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    void loadRanking(activeType);
    return () => { latestRequest.current++; };
  }, [activeType, loadRanking]);

  const showMyRankingBelow = !visibleError && myRanking !== null &&
    !rankings.some((entry) => entry.userId === currentUserId);
  const entriesByRank = new Map(rankings.map((entry) => [entry.rank, entry]));

  return (
    <main
      className="app-shell menu-scene ranking-shell"
      data-game-theme={themeId}
    >
      {themeId === "theme_christmas" && <SantaSleigh />}
      <section className="ranking-screen" aria-labelledby="ranking-title">
        <header className="ranking-header">
          <BackButton onClick={onBack} />
          <div className="ranking-heading">
            <Trophy size={28} aria-hidden="true" />
            <h1 className="menu-title" id="ranking-title">랭킹</h1>
          </div>
        </header>

        <div className="ranking-tabs" data-active-type={activeType} role="tablist" aria-label="랭킹 카테고리">
          {CATEGORIES.map((category) => (
            <button
              aria-selected={activeType === category.type}
              className={
                activeType === category.type
                  ? "ranking-tab is-active"
                  : "ranking-tab"
              }
              key={category.type}
              onClick={() => {
                if (activeType !== category.type) {
                  latestRequest.current++;
                  setLoading(true);
                  setRankings([]);
                  setMyRanking(null);
                  setActiveType(category.type);
                }
              }}
              role="tab"
              type="button"
            >
              {category.label}
            </button>
          ))}
        </div>

        <section className="ranking-card" aria-live="polite" aria-busy={loading}>
          {visibleError ? (
            <div className="ranking-error">
              <ErrorMessage error={visibleError} />
              <button
                className="menu-button menu-primary"
                disabled={loading}
                onClick={() => void loadRanking(activeType)}
                type="button"
              >
                다시 시도
              </button>
            </div>
          ) : (
            <>
              {rankings.length === 0 && (
                <p className="ranking-sr-only">
                  {loading ? "랭킹을 불러오는 중입니다..." : "아직 등록된 랭킹이 없습니다."}
                </p>
              )}
              <div className={`ranking-results${loading ? " is-loading" : ""}`} inert={loading}>
                <div className="ranking-podium" aria-label="상위 3명">
                  {PODIUM_RANKS.map((rank) => {
                    const entry = entriesByRank.get(rank);
                    return entry ? (
                      <PodiumPlayer key={rank} entry={entry} isCurrentUser={entry.userId === currentUserId} onSelectProfile={onSelectProfile} />
                    ) : <EmptyPodiumPlayer key={rank} rank={rank} />;
                  })}
                </div>
                <ol aria-label="랭킹 목록" className="ranking-list">
                  {LIST_RANKS.map((rank) => {
                    const entry = entriesByRank.get(rank);
                    return entry ? (
                      <RankingRow
                        currentUserId={currentUserId}
                        entry={entry}
                        onSelectProfile={onSelectProfile}
                        key={rank}
                      />
                    ) : <EmptyRankingRow key={rank} rank={rank} />;
                  })}
                  {showMyRankingBelow && myRanking && (
                    <>
                      <li aria-hidden="true" className="ranking-ellipsis">⋮</li>
                      <RankingRow
                        currentUserId={currentUserId}
                        entry={myRanking}
                        onSelectProfile={onSelectProfile}
                      />
                    </>
                  )}
                </ol>
              </div>
            </>
          )}
        </section>
      </section>
    </main>
  );
}

function PodiumPlayer({ entry, isCurrentUser, onSelectProfile }: {
  entry: RankingEntry;
  isCurrentUser: boolean;
  onSelectProfile: (userId: string) => void;
}) {
  const medal = MEDAL_ASSETS[entry.rank as keyof typeof MEDAL_ASSETS];
  return (
    <button
      type="button"
      className={`ranking-podium-player rank-${entry.rank}${isCurrentUser ? " is-current-user" : ""}`}
      aria-label={`${entry.rank}위 ${entry.nickname}, ${entry.score.toLocaleString()}점${isCurrentUser ? ", 내 랭킹" : ""}, 프로필 보기`}
      aria-current={isCurrentUser ? "true" : undefined}
      onClick={() => onSelectProfile(entry.userId)}
    >
      <img className="ranking-podium-medal" src={medal.src} alt="" aria-hidden="true" />
      <span className="ranking-podium-block">
        <span className="ranking-podium-rank">{entry.rank}</span>
        <span className="ranking-podium-name">{entry.nickname}{isCurrentUser && <span className="ranking-you">나</span>}</span>
        <strong className="ranking-podium-score">{entry.score.toLocaleString()}</strong>
      </span>
    </button>
  );
}

function EmptyPodiumPlayer({ rank }: { rank: keyof typeof MEDAL_ASSETS }) {
  return (
    <div className={`ranking-podium-player rank-${rank} is-empty`} aria-hidden="true">
      <img className="ranking-podium-medal" src={MEDAL_ASSETS[rank].src} alt="" />
      <span className="ranking-podium-block">
        <span className="ranking-podium-rank">{rank}</span>
        <span className="ranking-podium-name">-</span>
        <strong className="ranking-podium-score">-</strong>
      </span>
    </div>
  );
}

function EmptyRankingRow({ rank }: { rank: number }) {
  return (
    <li className="ranking-row is-empty" aria-hidden="true">
      <span className="ranking-position">{rank}</span>
      <span className="ranking-nickname">-</span>
      <strong className="ranking-score">-</strong>
    </li>
  );
}

function RankingRow({
  currentUserId,
  entry,
  onSelectProfile,
}: {
  currentUserId: string;
  entry: RankingEntry;
  onSelectProfile: (userId: string) => void;
}) {
  const isCurrentUser = entry.userId === currentUserId;
  const className = [
    "ranking-row",
    entry.rank <= 3 ? `rank-${entry.rank}` : "",
    isCurrentUser ? "is-current-user" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const medal = MEDAL_ASSETS[entry.rank as keyof typeof MEDAL_ASSETS];

  return (
    <li
      aria-current={isCurrentUser ? "true" : undefined}
      aria-label={`${entry.nickname} 프로필 보기`}
      className={className}
      onClick={() => onSelectProfile(entry.userId)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelectProfile(entry.userId);
        }
      }}
      role="button"
      tabIndex={0}
    >
      <span aria-label={`${entry.rank}위`} className={`ranking-position${isCurrentUser ? " ranking-position-own" : ""}`}>
        {medal && <img alt="" aria-hidden="true" className="ranking-medal" src={medal.src} />}
        {(isCurrentUser || !medal) && <span aria-hidden="true">{entry.rank}</span>}
      </span>
      <span className="ranking-nickname">
        {entry.nickname}
        {isCurrentUser && <span className="ranking-you">나</span>}
      </span>
      <strong className="ranking-score">{entry.score.toLocaleString()}</strong>
    </li>
  );
}

export default RankingScreen;
