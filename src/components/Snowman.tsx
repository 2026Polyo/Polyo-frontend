import styled from "@emotion/styled";
import snowman from "../asset/theme/christmas/snowman.png";

const Drift = styled.div`
  position: absolute;
  left: 0;
  bottom: var(--tree-bottom);
  z-index: 2;
  width: min(26vw, 33dvh, 330px);
  pointer-events: none;
  img { position: relative; display: block; width: 100%; }
  @media (max-width: 1250px) { width: min(13vw, 26dvh); }
  @media (max-width: 680px) {
    width: min(16vw, 14dvh);
    bottom: calc(var(--tree-bottom) - 7px);
  }
`;

export function Snowman() {
  return <Drift aria-hidden><img src={snowman} alt="" draggable={false} /></Drift>;
}
