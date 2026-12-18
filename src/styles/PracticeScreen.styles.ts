import styled from "@emotion/styled";

export const PracticeStage = styled.section`
  && {
    width: min(100%, 900px);
    margin-inline: auto;
  }

  .practice-workspace {
    display: grid;
    grid-template-columns: minmax(0, 530px) minmax(220px, 300px);
    justify-content: center;
    align-items: start;
    gap: 24px;
  }

  .practice-board-column {
    min-width: 0;
  }

  .practice-controls {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: clamp(4px, 1.3vw, 9px);
    padding: 8px 7px 10px;
    margin-bottom: 14px;
    background: var(--menu-paper);
    border: 1px solid var(--surface-card-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);

    button {
      --top: #62caff;
      --base: #2385e2;
      --edge: #1459aa;
      position: relative;
      display: grid;
      place-items: center;
      align-content: center;
      gap: 4px;
      min-width: 0;
      min-height: 60px;
      padding: 4px 0;
      border: 2px solid var(--base);
      border-radius: 13px;
      background: linear-gradient(var(--top), var(--base));
      box-shadow: inset 0 2px 0 #ffffff70, 0 3px var(--edge);
      color: white;
      font-size: clamp(11px, 2.7vw, 13px);
      font-weight: 900;
      line-height: 1.2;
      white-space: nowrap;
      text-shadow: 0 1px 2px var(--edge), 0 1px 3px var(--edge);
      cursor: pointer;
    }

    [data-theme="theme_neon"] { --top: #54459f; --base: #252055; --edge: #15103e; }
    [data-theme="theme_neon"] > svg:first-of-type { color: #58ffea; }
    [data-theme="theme_jelly"] { --top: #ff98ce; --base: #e63f8f; --edge: #a9195f; }
    [data-theme="theme_minecraft"] { --top: #86cd52; --base: #37964c; --edge: #246038; }
    [data-theme="theme_cat"] { --top: #c7a6ff; --base: #9664de; --edge: #6634a9; }

    button[aria-pressed="true"] {
      border-color: #fff49e;
      box-shadow: inset 0 2px 0 #ffffff66, 0 0 0 2px #ffb01b, 0 4px #e88a09;
    }
    .theme-check {
      position: absolute;
      top: -6px;
      right: -4px;
      width: 18px;
      height: 18px;
      padding: 3px;
      border-radius: 50%;
      background: #ffdc43;
      color: #663e0a;
      box-shadow: 0 1px 2px #89471675;
    }
  }

  .practice-actions {
    display: flex;
    justify-content: center;
    margin-top: 12px;
  }

  .practice-palette {
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    align-content: start;
    gap: 10px;
    min-width: 0;
    max-height: min(720px, calc(100dvh - 48px));
    padding: 16px;
    color: var(--text-strong);
    background: var(--menu-paper);
    border: 1px solid var(--surface-card-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
  }

  .practice-block-list.tray {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-content: start;
    gap: 8px;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    margin: 0;
    padding: 5px;
    background: transparent;
    border: 0;
    box-shadow: none;
    scrollbar-width: thin;
    scrollbar-color: var(--surface-card-border) transparent;
  }

  .practice-block-list .piece-preview {
    width: 100%;
    height: 82px;
    min-width: 0;
    padding: 6px;
    touch-action: pan-y;
    background: var(--menu-blue-button);
    border: 1px solid #579ee5;
    box-shadow: inset 0 0 0 2px #edfaff, 0 3px #72a9e2;
    border-radius: var(--radius-md);
  }

  .practice-block-list .piece-preview .mini-grid {
    --mini-cell-size: var(--practice-cell-size) !important;
    --mini-cell-gap: 2px !important;
    gap: 2px;
  }

  .practice-block-list .piece-preview.selected {
    box-shadow: inset 0 0 0 2px var(--accent);
    border-color: var(--accent);
  }

  .practice-block-list .piece-preview:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .practice-block-list .piece-preview:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }

  @media (max-width: 720px) {
    && {
      width: min(100%, 530px);
    }
    .practice-workspace {
      grid-template-columns: minmax(0, 1fr);
      gap: 20px;
    }
    .practice-palette {
      max-height: 340px;
      padding: 12px;
    }
    .practice-block-list.tray {
      grid-template-columns: none;
      grid-template-rows: repeat(2, 76px);
      grid-auto-flow: column;
      grid-auto-columns: 82px;
      overflow-x: auto;
      overflow-y: hidden;
      touch-action: pan-x;
    }
    .practice-block-list .piece-preview {
      height: 76px;
      touch-action: pan-x;
    }
  }
`;

export const PracticeCursorLayer = styled.div`
  position: fixed;
  inset: 0;
  z-index: 40;
  overflow: clip;
  contain: paint;
  pointer-events: none;

  .cursor-piece {
    position: absolute;
    pointer-events: none;
  }
`;

export const PracticeHeader = styled.header`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  column-gap: 8px;
  min-height: 44px;
  margin-bottom: 14px;

  > button {
    grid-column: 1;
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    min-height: 44px;
    padding: 8px 10px;
    font-size: 13px;
    white-space: nowrap;
  }

  > h1 {
    grid-column: 2;
    margin: 0;
    font-size: clamp(19px, 5vw, 28px);
    text-align: center;
    white-space: nowrap;
  }

  @media (max-width: 380px) {
    column-gap: 4px;

    > button {
      gap: 4px;
      padding: 6px 4px;
      font-size: 12px;
    }

    > button svg {
      width: 16px;
      height: 16px;
    }

    > h1 {
      font-size: 18px;
    }
  }
`;
