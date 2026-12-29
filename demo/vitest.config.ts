import { defineConfig } from "vitest/config";

// The views' own logic, and the Dashboard panel run against a stand-in shell (test/fakeShell.ts).
// The backend's tests are Rust: `cargo test` in backend/.
// The tests reload a view with `vi.resetModules()` to start it afresh, which only resets modules
// vitest transforms itself: @papote/plugin and @papote/plugin-common are linked from .sdk/
// (see scripts/build-sdk.mjs), where vitest would load them as they are, once for the whole run, so they are inlined.
export default defineConfig({
  test: { include: ["test/**/*.test.ts"], environment: "node", server: { deps: { inline: [/@papote\//] } } },
});
