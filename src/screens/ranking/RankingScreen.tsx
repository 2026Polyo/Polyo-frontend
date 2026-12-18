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

function RankingScreen({
  onBack,
  currentUserId,
  onSelectProfile,
  themeId,
}: RankingScreenProps) {
  const [activeType, setActiveType] = useState<RankingType>("normal");
  const [page, setPage] = useState(0);
  const [rankings, setRankings] = useState<RankingEntry[]>([]);
  const [myRanking, setMyRanking] = useState<RankingEntry | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<(ReportedError & { type: RankingType }) | null>(null);
  const latestRequest = useRef(0);
  const visibleError = error?.type === activeType ? error : null;

  const loadRanking = useCallback(async (type: RankingType, requestedPage: number) => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchRanking(type, requestedPage, currentUserId);
      if (request !== latestRequest.current) return;
      if (requestedPage > 0 && requestedPage >= result.totalPages) {
        setPage(Math.max(0, result.totalPages - 1));
        return;
      }
      setRankings(result.rankings);
      setMyRanking(result.myRanking);
      setTotalPages(result.totalPages);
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
    void loadRanking(activeType, page);
    return () => { latestRequest.current++; };
  }, [activeType, page, loadRanking]);

  const showMyRankingBelow = !visibleError && myRanking !== null &&
    !rankings.some((entry) => entry.userId === currentUserId);
  const podium = [2, 1, 3].map((rank) => rankings.find((entry) => entry.rank === rank));
  const hasPodium = podium.some(Boolean);
  const listRankings = hasPodium ? rankings.filter((entry) => entry.rank > 3) : rankings;

  return (
    <main
      className="app-shell menu-scene ranking-shell"
      data-game-theme={themeId}
    >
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
                  setTotalPages(0);
                  setPage(0);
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
                onClick={() => void loadRanking(activeType, page)}
                type="button"
              >
                다시 시도
              </button>
            </div>
          ) : loading && rankings.length === 0 ? (
            <p className="ranking-state">랭킹을 불러오는 중입니다...</p>
          ) : rankings.length === 0 ? (
            <p className="ranking-state">아직 등록된 랭킹이 없습니다.</p>
          ) : (
            <div className={`ranking-results${loading ? " is-loading" : ""}`} inert={loading}>
              {hasPodium && (
                <div className="ranking-podium" aria-label="상위 3명">
                  {podium.map((entry, index) => entry ? (
                    <PodiumPlayer key={entry.userId} entry={entry} isCurrentUser={entry.userId === currentUserId} onSelectProfile={onSelectProfile} />
                  ) : <div key={index} aria-hidden="true" />)}
                </div>
              )}
              <ol aria-label="랭킹 목록" className={`ranking-list${hasPodium ? " has-podium" : ""}${totalPages > 1 ? " is-paginated" : ""}`}>
                {listRankings.map((entry) => (
                  <RankingRow
                    currentUserId={currentUserId}
                    entry={entry}
                    onSelectProfile={onSelectProfile}
                    key={`${entry.userId}-${entry.rank}`}
                  />
                ))}
              </ol>
            </div>
          )}
          {showMyRankingBelow && myRanking && (
            <aside className="ranking-my-sticky" aria-label="내 랭킹">
              <ol className="ranking-list">
                <RankingRow currentUserId={currentUserId} entry={myRanking} onSelectProfile={onSelectProfile} />
              </ol>
            </aside>
          )}
          {!visibleError && totalPages > 0 && (
            <nav className="ranking-pagination" aria-label="랭킹 페이지">
              <button type="button" disabled={loading || page === 0} onClick={() => { latestRequest.current++; setLoading(true); setPage(page - 1); }}>이전</button>
              <span aria-live="polite">{page + 1} / {totalPages}</span>
              <button type="button" disabled={loading || page + 1 >= totalPages} onClick={() => { latestRequest.current++; setLoading(true); setPage(page + 1); }}>다음</button>
            </nav>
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
