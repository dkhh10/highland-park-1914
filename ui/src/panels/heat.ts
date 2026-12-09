// CSS version of the heat scale used by the 3D heatmap (world/src/world.ts heatColour).

const STOPS: [number, number, number][] = [
  [0x2c, 0x7b, 0xb6],
  [0xff, 0xff, 0xbf],
  [0xd7, 0x19, 0x1c],
];

export function heatCss(x: number | undefined | null): string {
  if (x === undefined || x === null || !Number.isFinite(x)) return "#777";
  const v = Math.max(0, Math.min(1, x));
  const [a, b, t] = v < 0.5 ? [STOPS[0], STOPS[1], v * 2] : [STOPS[1], STOPS[2], (v - 0.5) * 2];
  const c = a.map((ai, i) => Math.round(ai + (b[i] - ai) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
