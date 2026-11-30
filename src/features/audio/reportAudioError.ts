/** Load failures stay silent for players, but are visible in the dev console. */
export function reportAudioError(what: string, error: unknown): void {
  if (import.meta.env.DEV && import.meta.env.MODE !== "test")
    console.warn(`[audio] ${what} failed to load`, error);
}
