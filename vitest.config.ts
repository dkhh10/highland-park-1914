import { configDefaults, defineConfig } from "vitest/config";

// Agent worktrees under .claude/worktrees/ hold full copies of the repo; their tests belong to
// those branches, not to this checkout.
export default defineConfig({
  test: {
    // Simulation-heavy tests exceed the 5 s default when Blender bakes load the machine; a hang still fails.
    testTimeout: 60_000,
    // build/ holds agents' scratch scripts and intermediate outputs, never tests
    exclude: [...configDefaults.exclude, ".claude/worktrees/**", "build/**"],
  },
});
