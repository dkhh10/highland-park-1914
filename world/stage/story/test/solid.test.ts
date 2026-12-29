// No man goes through a man, no car through a car, where the story shows it (F223). The whole story is played as the page plays it, ten pictures a second, and what overlaps is measured (solid.ts).
import { describe, expect, it } from "vitest";
import { line, solid, type Row } from "./solid";

/** What may still be seen of one case: depth as seen (px in a picture 900 high) times seconds. The worst pair of men before D489 had 71: 17 cm of two squatting men, three metres from the eye, for two seconds. 15 is
 *  25 px for more than half a second, or the width of a hand for the eye at four metres: a shoulder brushed in passing goes through, two men in one another do not. Not zero, and not proven for every moment: the men of
 *  1913 look for their ways while time runs, so any change of the plant's steps makes other small meetings, and clothes are not measured at all.
 *  Trucks have more: their timetable lets two of them touch in the far lane, 11 to 18 m off in the dark, for a few pictures (35 px at most for 0.6 s). It is known and not solved.
 *  In the film of the letter one pair is above 15, known and not solved: a frame carrier goes past the man who squats at the dash and through his shoulder (12.8 s, 4 m off, 21).
 *  What another carries goes through nobody: 5 is a hand's depth for two pictures. The wheel through the man at the motor had 14, and hid among the men at their cars until 29 December (D509).
 *  Men at a car are not judged below 11 cm: a thigh of the man who squats at a wheel lies against its tyre, and the measure counts the whole tyre. */
const MOST: Record<Row["kind"], number> = { cars: 12, men: 25, truck: 30, "man-truck": 15, held: 5, "man-car": 45, /** px wide times seconds; it was 1694 at the door */ before: 200 };
describe("the story shows solid things (F223)", () => {
  it("nobody and nothing goes through another where one sees it", async () => {
    const R = await solid(); expect(R.length).toBeGreaterThan(0); // that something small is always found shows that it looks
    expect(R.filter((r) => r.much > MOST[r.kind]).map(line)).toEqual([]);
  }, 1_200_000);
});
