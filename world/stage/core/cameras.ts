// Named views for captures and critics. Plant feet and compass degrees (0 = plant north, 90 = east).
export interface View { X: number; Y: number; Z: number; yaw: number; pitch: number; fov?: number }
export const VIEWS: Record<string, View> = {
  start: { X: 767.9, Y: 333.3, Z: 5.45, yaw: 35, pitch: -1 },
  // along the row and the lines, from the same place in both years
  along: { X: 770.5, Y: 262, Z: 5.45, yaw: 12, pitch: -3 },
  between: { X: 790.4, Y: 190, Z: 5.45, yaw: 2, pitch: -4 },
  window: { X: 816, Y: 300, Z: 5.45, yaw: -12, pitch: -4 },
  near: { X: 773.6, Y: 330, Z: 5.45, yaw: 62, pitch: -13 },
  across: { X: 746, Y: 420, Z: 5.45, yaw: 80, pitch: -2 },
  dock: { X: 766, Y: 150, Z: 5.45, yaw: 170, pitch: -5 },
  end: { X: 781, Y: 590, Z: 5.45, yaw: 150, pitch: -6 },
  door: { X: 795, Y: 628, Z: 5.45, yaw: 118, pitch: -4 },
  above: { X: 760, Y: 230, Z: 11, yaw: 25, pitch: -16 },
};
/** Name, or X,Y,Z,yaw,pitch[,fov] in feet and degrees. */
export function parseView(s: string): View {
  if (VIEWS[s]) return VIEWS[s];
  const n = s.split(",").map(Number);
  if (n.length < 5 || n.some((v) => !Number.isFinite(v))) throw new Error(`unknown view ${s}; names: ${Object.keys(VIEWS).join(" ")}, or X,Y,Z,yaw,pitch[,fov]`);
  return { X: n[0], Y: n[1], Z: n[2], yaw: n[3], pitch: n[4], fov: n[5] };
}
export const viewToWorld = (v: View): [number, number, number, number, number] => [v.X * 0.3048, v.Z * 0.3048, -v.Y * 0.3048, (-v.yaw * Math.PI) / 180, (v.pitch * Math.PI) / 180];
