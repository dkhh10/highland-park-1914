// Faint thumb-stick hints drawn where a thumb lands (left: move, right: look, two fingers on
// one side: height). Plain DOM, updated straight from the camera rig's touch events so a
// moving thumb never re-renders the panels.

import type { StickEvent } from "../../world/src/camera";

const KNOB_MAX = 60; // px: the knob stops at the stick's full deflection

export function createStickHints(parent: HTMLElement = document.body): (e: StickEvent) => void {
  const layer = document.createElement("div");
  layer.className = "stick-layer";
  layer.setAttribute("aria-hidden", "true");
  layer.setAttribute("data-testid", "stick-hints");
  parent.appendChild(layer);
  const els = new Map<number, { ring: HTMLDivElement; knob: HTMLDivElement; label: HTMLDivElement }>();
  return (e) => {
    let el = els.get(e.id);
    if (e.phase === "end") {
      if (el) {
        el.ring.remove();
        els.delete(e.id);
      }
      return;
    }
    if (!el) {
      const ring = document.createElement("div");
      const knob = document.createElement("div");
      const label = document.createElement("div");
      knob.className = "stick-knob";
      label.className = "stick-label";
      ring.append(knob, label);
      layer.appendChild(ring);
      el = { ring, knob, label };
      els.set(e.id, el);
    }
    el.ring.className = `stick-ring ${e.kind}`;
    el.ring.setAttribute("data-kind", e.kind);
    el.label.textContent = e.kind === "move" ? "move" : e.kind === "look" ? "look" : "height";
    el.ring.style.transform = `translate(${e.x0}px, ${e.y0}px)`;
    let dx = e.x - e.x0;
    let dy = e.y - e.y0;
    if (e.kind === "height") dx = 0;
    const d = Math.hypot(dx, dy);
    if (d > KNOB_MAX) {
      dx *= KNOB_MAX / d;
      dy *= KNOB_MAX / d;
    }
    el.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
}
