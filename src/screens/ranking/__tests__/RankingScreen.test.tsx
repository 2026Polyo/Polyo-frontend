import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RankingScreen from "../RankingScreen";

describe("ranking screen without data", () => {
  it("keeps the podium blocks and list rows for every rank", () => {
    const markup = renderToStaticMarkup(
      <RankingScreen
        currentUserId="1"
        onBack={() => {}}
        onSelectProfile={() => {}}
        themeId="theme_classic"
      />,
    );

    for (const rank of [1, 2, 3]) {
      expect(markup).toContain(`ranking-podium-player rank-${rank} is-empty`);
    }
    expect(markup.match(/class="ranking-row is-empty"/g)).toHaveLength(7);
    for (const rank of [4, 5, 6, 7, 8, 9, 10]) {
      expect(markup).toContain(`<span class="ranking-position">${rank}</span>`);
    }
    expect(markup).toContain("랭킹을 불러오는 중입니다...");
  });
});
