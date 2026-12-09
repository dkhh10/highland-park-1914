// The dressing expansion moved to world/src/dressing.ts so the runtime shares it; this module
// keeps the build tools' import path (expand_instances.ts, pack_env.ts). One implementation.
export * from '../src/dressing';
