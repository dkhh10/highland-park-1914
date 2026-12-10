/**
 * The lamp variation rule lives in world/src/lampVariation.ts (shared by the bake input written
 * by expand_instances.ts and the runtime's envBuild.ts). Re-exported here for the tools.
 */
export { applyLampVariation, lampVariationOf, type LampVariation, type VariedLamp } from '../src/lampVariation';
