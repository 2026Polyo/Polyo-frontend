const urls = import.meta.glob<string>("../../asset/theme/jelly/*.webp", {
  eager: true,
  import: "default",
});

export function jellyTexture(color: string): string {
  return urls[`../../asset/theme/jelly/${color}.webp`] ?? urls["../../asset/theme/jelly/cyan.webp"];
}

let loading: Promise<void> | undefined;

// Keep the CSS tiles until the complete palette can be drawn, including on Safari.
export function preloadJellyTextures() {
  if (typeof Image === "undefined" || !Image.prototype.decode) return;
  if (loading) return loading;
  document.documentElement.dataset.jellyTextures = "loading";
  loading = Promise.all(Object.values(urls).map(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
  })).then(() => {
    document.documentElement.dataset.jellyTextures = "ready";
  }).catch(() => {
    delete document.documentElement.dataset.jellyTextures;
    loading = undefined;
  });
  return loading;
}
