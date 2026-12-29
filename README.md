# Papote example plugins

Two small plugins for people writing their own [Papote](https://github.com/papotelabs/papote) plugin, built outside the Papote repository. Each is MIT-licensed and sandboxed; neither uses `"power"`.

| Plugin | What it shows an author |
| --- | --- |
| [`demo`](demo) | Every part a plugin can lend Papote, with dice: an agent tool (`roll_dice`) that answers with a card; a status item; a Dice tab and a Log tab (Papote's log widget); a Dashboard panel with its own settings; a sandbox probe (`probe_sandbox`) whose reads and refused writes show in the Activity pane; a slot it offers to other plugins (`demo.face`); and a contribution to another plugin (`TODO` marks in the Files editor). Views are TypeScript on `@papote/plugin`, bundled with esbuild; the backend is a Rust WebAssembly component on `papote-plugin-sdk`. Its one permission is `files.read:${workspace}`. |
| [`dice-faces`](dice-faces) | A backend with no views that fills another plugin's slot: it answers the demo's `demo.face` with the picture of each die (⚀ to ⚅), and handles a call that comes from another plugin through Papote. It needs no permission. |

The demo `requires` dice-faces, so install both to see the faces.

## What outside a Papote checkout means

Papote's SDK is not published. Both plugins take it from one pinned commit of `papotelabs/papote`:

- Rust: `papote-plugin-sdk`, a Cargo git dependency with `rev = "…"` in each `backend/Cargo.toml`.
- TypeScript: `@papote/plugin` and `@papote/plugin-common`, pnpm git dependencies at the same commit (`&path:/packages/…`) in each plugin's `package.json`. `@papote/plugin-common` depends on `@papote/plugin` as `workspace:*`, so `pnpm-workspace.yaml` overrides that with the same git dependency.

To move to a newer Papote, change the commit in those four places (the two `Cargo.toml`, the two `package.json`, and the override), then refresh both lockfiles (`cargo update -p papote-plugin-sdk`, `pnpm install --no-frozen-lockfile`). The lockfiles, `pnpm-lock.yaml` and `Cargo.lock`, are committed: builds use `pnpm install --frozen-lockfile` and `cargo --locked`.

`@papote/plugin` publishes `dist/`, which a git dependency does not build. `scripts/build-sdk.mjs`, the root's `postinstall`, fetches the same commit, builds the package as Papote does and copies its `dist/` into the installed package. It needs `git` and network access.

## Build and test

You need Node 22.6 or later, pnpm 10, and Rust 1.90 with the `wasm32-wasip2` target (`rust-toolchain.toml` asks rustup for both).

```sh
pnpm install --frozen-lockfile   # installs, then builds @papote/plugin's dist/
pnpm build                       # demo/dist and dice-faces/dist: views, and the backends' .wasm
pnpm typecheck                   # the demo's views and tests
pnpm test                        # vitest for the views, cargo fmt --check and cargo test for the backends
```

`pnpm build` leaves each plugin ready to load from its folder (`plugin.json` and `dist/`). Set `PAPOTE_CARGO_LOCKED=1` to build the backends with `--locked`, as Papote's catalogue build does.

## License

MIT, see [LICENSE](LICENSE).
