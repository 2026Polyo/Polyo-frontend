import styled from "@emotion/styled";

export const PracticeStage = styled.section`
  && {
    width: min(100%, 900px);
    margin-inline: auto;
    --practice-panel-bg: var(--menu-paper);
    --practice-panel-border: var(--surface-card-border);
    --practice-panel-shadow: var(--shadow-sm);
    --practice-button-bg: var(--menu-blue-button);
    --practice-button-border: #579ee5;
    --practice-button-shadow: inset 0 0 0 2px #edfaff, 0 3px #72a9e2;
    --practice-ink: var(--menu-ink);
    --practice-muted: var(--text-muted);
  }

  main.practice-shell[data-game-theme]:not([data-game-theme="theme_classic"]) & {
    --practice-panel-bg: var(--surface-card);
    --practice-panel-border: var(--surface-card-border);
    --practice-panel-shadow: var(--shadow-md);
    --practice-button-bg: var(--panel-slot);
    --practice-button-border: var(--panel-dark-border);
    --practice-button-shadow: var(--shadow-sm);
    --practice-ink: var(--text-strong);
    --practice-muted: var(--text-muted);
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

  .placement-hint {
    color: var(--text-muted);
  }

  .practice-controls {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    margin-bottom: 14px;
    color: var(--practice-ink);
    background: var(--practice-panel-bg);
    border: 1px solid var(--practice-panel-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--practice-panel-shadow);
  }

  .practice-controls label {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-width: 0;
    font-size: 13px;
    font-weight: 800;
  }

  .practice-theme-label {
    flex: none;
    color: var(--practice-ink);
    font-size: 13px;
    font-weight: 800;
  }

  .practice-theme-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex: 1;
    min-width: 0;
    min-height: 42px;
    padding: 6px 12px;
    color: var(--practice-ink);
    background: var(--practice-button-bg);
    border: 1px solid var(--practice-button-border);
    box-shadow: var(--practice-button-shadow);
    border-radius: var(--radius-md);
    font: inherit;
    font-size: 13px;
    font-weight: 800;
    text-align: left;
    cursor: pointer;
  }

  .practice-theme-trigger span:last-child {
    color: var(--practice-muted);
    font-size: 11px;
    font-weight: 700;
  }

  .practice-theme-trigger:hover {
    filter: brightness(1.03);
    transform: translateY(-1px);
  }

  .practice-theme-trigger:active {
    transform: translateY(2px);
    box-shadow: var(--practice-button-shadow);
  }

  .practice-theme-trigger:focus-visible,
  .practice-theme-option:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 3px;
  }

  .practice-theme-dialog {
    width: min(680px, calc(100vw - 28px));
    max-height: min(760px, calc(100dvh - 28px));
    margin: auto;
    padding: 22px;
    color: var(--practice-ink);
    background: var(--practice-panel-bg);
    border: 2px solid var(--practice-panel-border);
    border-radius: clamp(19px, 4vw, 29px);
    box-shadow: var(--practice-panel-shadow);
  }

  .practice-theme-dialog::backdrop {
    background: #10275e99;
  }

  .practice-theme-dialog-close {
    position: absolute;
    top: 12px;
    right: 12px;
  }

  .practice-theme-dialog-header {
    padding: 4px 42px 16px 2px;
  }

  .practice-theme-dialog-kicker {
    display: block;
    margin-bottom: 3px;
    color: var(--practice-muted);
    font-size: 11px;
    font-weight: 800;
  }

  .practice-theme-dialog h2 {
    margin: 0;
    color: var(--practice-ink);
    font-size: clamp(22px, 5vw, 30px);
    font-weight: 950;
  }

  .practice-theme-dialog-header p {
    margin: 5px 0 0;
    color: var(--text-muted);
    font-size: 12px;
  }

  .practice-theme-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    max-height: calc(100dvh - 170px);
    overflow-y: auto;
    padding: 2px;
    scrollbar-width: thin;
  }

  .practice-theme-option {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 0;
    overflow: hidden;
    color: var(--practice-ink);
    background: var(--practice-panel-bg);
    border: 2px solid var(--practice-panel-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--practice-panel-shadow);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
  }

  .practice-theme-option:hover {
    transform: translateY(-2px);
    border-color: var(--practice-button-border);
    box-shadow: var(--practice-panel-shadow);
  }

  .practice-theme-option.selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent), var(--shadow-md);
  }

  .practice-theme-option .shop-preview {
    width: 100%;
    padding: 12px 10px 10px;
  }

  .practice-theme-option .shop-preview-board {
    width: min(100%, 148px);
    padding: 7px;
  }

  .practice-theme-option .shop-swatches {
    margin-top: 9px;
  }

  .practice-theme-option-name {
    display: block;
    padding: 11px 13px 13px;
    color: var(--practice-ink);
    font-size: 14px;
  }

  .practice-theme-option-check {
    position: absolute;
    top: 10px;
    right: 10px;
    padding: 4px 7px;
    color: white;
    background: var(--accent);
    border-radius: 999px;
    font-size: 10px;
    font-weight: 900;
  }

  @media (max-width: 480px) {
    .practice-theme-dialog {
      padding: 16px;
    }

    .practice-theme-options {
      grid-template-columns: 1fr;
    }
  }

  .practice-controls select {
    flex: 1;
    min-width: 0;
    min-height: 42px;
    padding: 6px 10px;
    color: var(--practice-ink);
    background: var(--practice-button-bg);
    border: 1px solid var(--practice-button-border);
    box-shadow: var(--practice-button-shadow);
    border-radius: var(--radius-md);
    font: inherit;
  }

  .practice-actions {
    display: flex;
    justify-content: center;
    margin-top: 12px;
  }

  .practice-palette {
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr);
    align-content: start;
    gap: 10px;
    min-width: 0;
    max-height: min(720px, calc(100dvh - 48px));
    padding: 16px;
    color: var(--practice-ink);
    background: var(--practice-panel-bg);
    border: 1px solid var(--practice-panel-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--practice-panel-shadow);
  }

  .practice-palette-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .practice-palette h2 {
    margin: 0;
    font-size: 19px;
  }
  .practice-palette-heading > span {
    color: var(--text-muted);
    font-size: 12px;
  }
  .practice-palette > p {
    margin: 0;
    color: var(--text-muted);
    font-size: 12px;
    line-height: 1.5;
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
    scrollbar-color: var(--practice-panel-border) transparent;
  }

  .practice-block-list .piece-preview {
    width: 100%;
    height: 82px;
    min-width: 0;
    padding: 6px;
    touch-action: pan-y;
    background: var(--practice-button-bg);
    border: 1px solid var(--practice-button-border);
    box-shadow: var(--practice-button-shadow);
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
