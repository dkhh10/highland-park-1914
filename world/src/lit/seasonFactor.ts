/**
 * Season factor of the daylight exposure time T_day in the flash dose rule (D236 ruling 1, D237 ruling 4;
 * light-season54). Pure functions, no three.js: used by litConstants.ts and the unit tests.
 *
 * Bennett's table (S320 p.231) gives exposures "in the best light at midday in June". The model's light is
 * that of another date and hour, so T_day = Bennett x stop x plate x season, with
 *
 *   season = E_h(June midday) / E_h(date, 10:00 solar time)
 *
 * E_h is the outdoor horizontal illuminance under a dense overcast, read from Kimball and Hand's table by
 * solar altitude (S384 Table 4, p.618: 726 / 1,505 / 2,150 / 2,950 fc at 20.2 / 41.0 / 61.4 / 71.4 deg;
 * "no seasonal variation" beyond solar altitude). Interpolation is linear in altitude between the rows and
 * linear extrapolation beyond them (below 20.2 deg only in late November to mid January at 10:00). Solar
 * altitude from world/src/lighting/sun.ts (Cooper declination, about 0.5 deg) at the site latitude.
 *
 * A date of a plate is a range (docs/research/exposure_regime_per_plate.md §3): the factor is evaluated for
 * every day of the range; its nominal value is the geometric middle of the smallest and largest daily factor
 * (the same "geometric middle" convention as the D220 factor of 2 to 4 -> 2.83), and min and max are kept as
 * the range. The hour is not known on any plate (10:00 solar time, as every camera file and the bake sky).
 *
 * Caveat (D236 r1, recorded with the values): this assumes Bennett's "best light" means an overcast June
 * midday. If a source shows it means clear sky, the factor is redone (the clear June midday would be the
 * larger reference, S389 notwithstanding).
 */
import { dayOfYear, sunPosition, SITE } from "../lighting/sun";

export interface OvercastTable {
  altitude_deg: number[];
  horizontal_fc: number[];
}

/** S384 Table 4, p.618 (page image): horizontal illumination under dense cloud, Washington 1921-22. */
export const S384_OVERCAST: OvercastTable = { altitude_deg: [20.2, 41.0, 61.4, 71.4], horizontal_fc: [726, 1505, 2150, 2950] };

/** Horizontal overcast illuminance (fc) at a solar altitude: linear in altitude, extrapolated past the end rows. */
export function overcastHorizontal(altDeg: number, t: OvercastTable = S384_OVERCAST): number {
  const a = t.altitude_deg, e = t.horizontal_fc;
  if (a.length !== e.length || a.length < 2) throw new Error("overcast table: need two or more rows of equal length");
  let i = 0;
  while (i < a.length - 2 && altDeg > a[i + 1]) i++;
  const f = (altDeg - a[i]) / (a[i + 1] - a[i]);
  return Math.max(0, e[i] + f * (e[i + 1] - e[i]));
}

function parseSolarHour(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h + (m || 0) / 60;
}

/** Solar altitude (deg) on an ISO date at an apparent solar time "hh:mm". */
export function solarAltitude(isoDate: string, solarTime: string, latitudeDeg: number = SITE.latitudeDeg): number {
  return sunPosition({ dayOfYear: dayOfYear(isoDate), solarHour: parseSolarHour(solarTime), latitudeDeg }).altitudeDeg;
}

export interface SeasonSpec {
  /** Hour of the model's light, apparent solar time (10:00: every camera file and the bake sky). */
  solarTime: string;
  /** Bennett's reference light: date and solar time ("midday in June"). */
  reference: { date: string; solarTime: string };
  latitude_deg?: number;
  table?: OvercastTable;
}

/** Season factor for one day: E_h(reference) / E_h(day at spec.solarTime). */
export function seasonFactorOn(isoDate: string, spec: SeasonSpec): number {
  const lat = spec.latitude_deg ?? SITE.latitudeDeg;
  const t = spec.table ?? S384_OVERCAST;
  const ref = overcastHorizontal(solarAltitude(spec.reference.date, spec.reference.solarTime, lat), t);
  return ref / overcastHorizontal(solarAltitude(isoDate, spec.solarTime, lat), t);
}

function isoDays(from: string, to: string): string[] {
  const p = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  const a = p(from), b = p(to);
  if (!(b >= a)) throw new Error(`season range: ${from} .. ${to} is empty`);
  const out: string[] = [];
  for (let t = a; t <= b; t += 86400000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export interface SeasonResult {
  /** Geometric middle of min and max (the value used). */
  factor: number;
  min: number;
  max: number;
  minDate: string;
  maxDate: string;
  /** Solar altitude range at spec.solarTime over the range (deg). */
  altitude_deg: [number, number];
}

/** Season factor over a date range (inclusive, ISO dates): nominal = sqrt(min x max). */
export function seasonFactorRange(from: string, to: string, spec: SeasonSpec): SeasonResult {
  const lat = spec.latitude_deg ?? SITE.latitudeDeg;
  let min = Infinity, max = -Infinity, minDate = from, maxDate = from, aLo = Infinity, aHi = -Infinity;
  for (const d of isoDays(from, to)) {
    const f = seasonFactorOn(d, spec);
    const alt = solarAltitude(d, spec.solarTime, lat);
    if (f < min) { min = f; minDate = d; }
    if (f > max) { max = f; maxDate = d; }
    aLo = Math.min(aLo, alt);
    aHi = Math.max(aHi, alt);
  }
  return { factor: Math.sqrt(min * max), min, max, minDate, maxDate, altitude_deg: [aLo, aHi] };
}

/** The D220 dose chain without its season term: Bennett's centre, the stop and the plate. */
export interface DoseBase {
  /** Bennett, skylit workshops at f/16 on 200 H and D, best light: centre of 10-20 s (S320 p.231). */
  bennett_s: number;
  /** Working stop over Bennett's: (11/16)^2 (S320 p.257, Crabtree's f/11). */
  stopFactor: number;
  /** Plate over Bennett's 200 H and D: 200 / (34 / inertia) (S320 pp.480-481; photo1914 exposure.flash.inertia_cms). */
  plateFactor: number;
  /** Open-flash shutter time (charge_src; S367 p.132). */
  tOpen_s: number;
}

/** T_day (s) for a season factor. */
export function tDay(base: DoseBase, season: number): number {
  return base.bennett_s * base.stopFactor * base.plateFactor * season;
}

/** Dose rule constant k = T_day / (9 t_open), per m^2 (D220 ruling 1). */
export function doseK(base: DoseBase, season: number): number {
  return tDay(base, season) / (9 * base.tOpen_s);
}
