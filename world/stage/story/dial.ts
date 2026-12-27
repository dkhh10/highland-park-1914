// A small clock at the edge of the picture, seen only while the plant's time runs faster than life: its hands turn as fast as time does. No number.
const NS = "http://www.w3.org/2000/svg";
export class Dial {
  private readonly el: SVGSVGElement; private readonly hour: SVGElement; private readonly minute: SVGElement; private shown = 0; private want = 0;
  constructor(parent: HTMLElement) {
    const add = (name: string, at: Record<string, string | number>, to: Element) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(at)) e.setAttribute(k, String(v)); to.append(e); return e; };
    this.el = add("svg", { id: "dial", viewBox: "-50 -50 100 100", "aria-label": "Time runs faster" }, parent) as SVGSVGElement;
    add("circle", { r: 46, class: "face" }, this.el); for (let i = 0; i < 12; i++) add("line", { y1: -41, y2: i % 3 ? -37 : -33, transform: `rotate(${30 * i})` }, this.el);
    this.hour = add("line", { y1: 4, y2: -21, class: "hour" }, this.el); this.minute = add("line", { y1: 6, y2: -34, class: "minute" }, this.el);
  }
  /** Seconds since midnight, null: time runs as in life. */
  set(day: number | null, _rate = 1): void { this.want = day === null ? 0 : 1; if (day === null) return; this.minute.setAttribute("transform", `rotate(${(day / 10) % 360})`); this.hour.setAttribute("transform", `rotate(${(day / 120) % 360})`); }
  tick(dt: number): void { this.shown += Math.max(-dt / 0.6, Math.min(dt / 0.6, this.want - this.shown)); this.el.style.opacity = String(this.shown); }
}
