import { configDefaults, defineConfig } from "vitest/config";

// Agent worktrees under .claude/worktrees/ hold full copies of the repo; their tests belong to
// those branches, not to this checkout.
export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, ".claude/worktrees/**"],
  },
});
