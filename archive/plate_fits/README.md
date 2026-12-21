# Archived plate-fit instruments (light cleanse 50, D223 ruling 4)

Everything here measured renders of the twin against the 8 matched check-4 photographs
(R001, R002, R003, R004, R108, R110, R111, R112) or chose parameters from such measurements:
tone zones per plate (`world/tone_regions.*`), flash-fit surface rectangles
(`world/flash_fit_surfaces.json`), and the tools that read them (`tools/`). Under D217 ruling 2
and D223 a matched photograph may say what is wrong, never what a value should be, so these
must not run again. They are kept only as the record behind the values marked `*_withdrawn*`
in the parameter files.

The paths inside the files are the old ones (`world/materials/tone_regions.json`,
`world/lighting/flash_fit_surfaces.json`, `tools/flash_fit.ts`); they are deliberately not
updated, so the scripts fail if someone runs them from here. Nothing in `world/`, `scorer/`,
`sim/`, `ui/` or the live `tools/` imports this folder (`world/test/cleanse50.test.ts` checks).
