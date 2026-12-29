// Gives the installed @papote/plugin its dist/. Run by the root's `postinstall`, so `pnpm install`
// leaves a package the views can import.
//
// Why: @papote/plugin is a pnpm git dependency, pinned to one commit of papotelabs/papote, but its
// `exports` point at dist/, which that repository does not commit and a git dependency does not
// build (no `prepare` script; its `files` also leave src/ out of what pnpm installs). So this script
// fetches the same commit (only packages/plugin and bindings/, which the build reads), builds the
// package there as Papote does (`pnpm --filter @papote/plugin run build`) and copies dist/ into the
// installed package. If Papote's package gains a `prepare` script, delete this script and the
// `postinstall` entry.

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const REPOSITORY = "https://github.com/papotelabs/papote.git";

/** The Papote commit the dependencies are pinned to, read from the workspace's override. */
const rev = /@papote\/plugin"?:\s*"?git\+[^#\s"]+#([0-9a-f]{40})/.exec(readFileSync(join(root, "pnpm-workspace.yaml"), "utf8"))?.[1];
if (!rev) throw new Error("build-sdk: no pinned Papote commit found in pnpm-workspace.yaml");

/** The installed package every importer of @papote/plugin resolves to. */
const installed = new Set();
for (const plugin of ["demo"]) {
  const link = join(root, plugin, "node_modules", "@papote", "plugin");
  if (existsSync(link)) installed.add(realpathSync(link));
}
const missing = [...installed].filter((dir) => !existsSync(join(dir, "dist", "packages", "plugin", "src", "index.js")));
if (missing.length === 0) process.exit(0);

/** Runs a program, failing the script with its own status. `pnpm` is a .cmd on Windows. */
function run(command, args, cwd) {
  const [program, argv] = process.platform === "win32" && command === "pnpm" ? ["cmd.exe", ["/d", "/s", "/c", command, ...args]] : [command, args];
  const done = spawnSync(program, argv, { cwd, stdio: ["ignore", "inherit", "inherit"] });
  if (done.error || done.status !== 0) {
    console.error(`build-sdk: \`${command} ${args.join(" ")}\` failed${done.error ? `: ${done.error.message}` : ` (exit ${done.status})`}`);
    process.exit(done.status ?? 1);
  }
}

const work = mkdtempSync(join(tmpdir(), "papote-sdk-"));
try {
  run("git", ["init", "--quiet", work], root);
  run("git", ["remote", "add", "origin", REPOSITORY], work);
  run("git", ["sparse-checkout", "set", "packages/plugin", "bindings"], work);
  run("git", ["fetch", "--quiet", "--depth", "1", "--filter=blob:none", "origin", rev], work);
  run("git", ["checkout", "--quiet", "FETCH_HEAD"], work);
  run("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts", "--filter", "@papote/plugin"], work);
  run("pnpm", ["--filter", "@papote/plugin", "run", "build"], work);
  for (const dir of missing) cpSync(join(work, "packages", "plugin", "dist"), join(dir, "dist"), { recursive: true });
  console.error(`build-sdk: @papote/plugin ${rev.slice(0, 12)}: dist/ built`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
