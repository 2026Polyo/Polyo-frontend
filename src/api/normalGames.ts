import { ApiRequestError, requestWithToken } from "./scores";

/** 서버가 발급한 일반모드 시작 정보. 게임은 이 값으로만 시작한다. */
export interface NormalGameStart {
  gameId: string;
  seed: number;
  /** 기본 블록 덱 id(보낸 순서 그대로). */
  deck: string[];
  /** 들고 들어가는 특수블록 id. */
  specials: string[];
  /** 계정에 해금된 기본 블록 id(기본 덱 제외). 특수블록 보상 후보를 정한다. */
  unlocked: string[];
}

function matchesIds(actual: string[], expected: string[]) {
  return Array.isArray(actual) && actual.length === expected.length &&
    actual.every((id, index) => id === expected[index]);
}

export async function startNormalGame(deck: string[], specials: string[]) {
  const start = await requestWithToken<NormalGameStart>(
    "/api/v1/normal-games",
    { method: "POST", body: JSON.stringify({ deck, specials }) },
    "일반모드를 시작하지 못했습니다.",
  );
  // 시드가 누락되면 난수 엔진이 0으로 변환하므로 엔진에 전달하기 전에 검사한다.
  if (
    typeof start.gameId !== "string" || !start.gameId.trim() ||
    !Number.isInteger(start.seed) || start.seed < 0 || start.seed > 0xffffffff ||
    !matchesIds(start.deck, deck) || !matchesIds(start.specials, specials) ||
    !Array.isArray(start.unlocked) || !start.unlocked.every((id) => typeof id === "string")
  ) {
    throw new ApiRequestError("게임 시작 정보가 올바르지 않습니다.", "INVALID_GAME_SETUP", 200, false);
  }
  return start;
}
