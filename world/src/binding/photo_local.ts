// Placeholder "1914 photo" look as a CSS filter on the canvas plus a vignette overlay.
// MERGE NOTE: world_scene.md §9 assigns the real post-process to world/src/photo1914.ts (lighting
// agent). When it lands, setPhotoMode() should switch that pass on instead of the CSS filter.

let vignette: HTMLDivElement | null = null;

export function setPhotoMode(canvas: HTMLCanvasElement, on: boolean): void {
  canvas.style.filter = on ? "grayscale(1) sepia(0.18) contrast(1.18) brightness(0.92) blur(0.4px)" : "";
  if (on && !vignette) {
    vignette = document.createElement("div");
    vignette.dataset.testid = "photo-vignette";
    vignette.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(20,14,8,0.55) 100%);";
    document.body.appendChild(vignette);
  } else if (!on && vignette) {
    vignette.remove();
    vignette = null;
  }
}
