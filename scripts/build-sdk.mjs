// Provides Papote's TypeScript SDK, @papote/plugin (built) and @papote/plugin-common, in `.sdk/`.
// Run by the root's `postinstall`, so `pnpm install` leaves packages the plugins can import.
//
// Why: Papote's SDK is not published, and pnpm cannot install a subfolder of a git repository
// reliably (the lockfile drops the `path`, so both packages came out as the repository's root).
// The plugins depend on `link:` folders of `.sdk/` instead (gitignored; the root's too, for what
// plugin-common imports), which this script fills from one pinned commit of papotelabs/papote: it
// fetches only packages/plugin, packages/plugin-common and bindings/ (which the build reads), builds
// @papote/plugin there as Papote does (`pnpm --filter @papote/plugin run build`, since its `exports`
// point at dist/) and copies both packages. If Papote publishes them, delete this script, `.sdk/`
// and the `postinstall` entry.
//
// To move to a newer Papote, change PAPOTE_REV below (and `rev` in the two backend/Cargo.toml).

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The one Papote commit the TypeScript SDK comes from. */
const PAPOTE_REV = "b697d2beba2537ad29cb6df35336c8a81065615e";
const REPOSITORY = "https://github.com/papotelabs/papote.git";

const root = fileURLToPath(new URL("..", import.meta.url));
const sdk = join(root, ".sdk");
const stamp = join(sdk, "REV");

if (existsSync(stamp) && readFileSync(stamp, "utf8").trim() === PAPOTE_REV) process.exit(0);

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
  run("git", ["sparse-checkout", "set", "packages/plugin", "packages/plugin-common", "bindings"], work);
  run("git", ["fetch", "--quiet", "--depth", "1", "--filter=blob:none", "origin", PAPOTE_REV], work);
  run("git", ["checkout", "--quiet", "FETCH_HEAD"], work);
  run("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts", "--filter", "@papote/plugin"], work);
  run("pnpm", ["--filter", "@papote/plugin", "run", "build"], work);

  rmSync(sdk, { recursive: true, force: true });
  mkdirSync(join(sdk, "packages"), { recursive: true });
  for (const name of ["plugin", "plugin-common"]) {
    cpSync(join(work, "packages", name), join(sdk, "packages", name), {
      recursive: true,
      filter: (path) => !/[\\/]node_modules([\\/]|$)/.test(path),
    });
  }
  writeFileSync(stamp, `${PAPOTE_REV}\n`);
  console.error(`build-sdk: @papote/plugin and @papote/plugin-common ${PAPOTE_REV.slice(0, 12)}: ready in .sdk/`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
