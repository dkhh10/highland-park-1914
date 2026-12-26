// What the visitor has before his eyes now. A stock that nobody of the simulation refills may change only where he does not see it (D253, D259, F116): the cars
// module judges that for what it draws itself, the choreography for the rows of wheels, whose ends its men walk to (core/wheels.ts). Set by cars/show.ts for every
// picture; without a visitor (workers, tests of the choreography) and while the clock runs fast there is nobody who could see it.
/** Is a thing of 1.6 m round (x, y, z) in his view? Without y: something low on the floor. */
export type Sees = (x: number, z: number, y?: number) => boolean;
/** Farther off nobody notices whether a stack is higher than before (m, estimate): a wheel is then about 10 pixels high in a picture of 900. */
export const EYESIGHT = 60;
export const eyes: { sees?: Sees } = {};
