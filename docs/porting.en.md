# Porting and testing Qwen Code Termux Air

[简体中文](移植与验证.md) · [Installation and upgrades](../README.en.md) · [Releases](https://github.com/emoair/qwen-code-termux-air/releases)

Air `0.34.0-termux.1` targets Termux on Android arm64 and uses Qwen Code `v0.34.0`. Users of `0.31.1-termux.1` can upgrade in place from the local archive without repeating the import.

## Comparing the source trees

Air builds on Davide A. Guglielmi’s Android compatibility work in [DioNanos/qwen-code-termux](https://github.com/DioNanos/qwen-code-termux). Comparing that port with the same release of [QwenLM/qwen-code](https://github.com/QwenLM/qwen-code) isolates the Termux changes. A second comparison shows how upstream refactored the affected code through v0.34.0. The original port changed [71 files](legacy-diff.txt), including tests, CI, licensing and maintenance files.

| Project | Tag | Commit | Role |
| --- | --- | --- | --- |
| Qwen Code | `v0.22.2` | `0d573e45275f` | Original upstream baseline |
| Qwen Code Termux | `v0.22.2-termux` | `fbb626ee047c` | Original port and session format |
| Qwen Code | `v0.34.0` | `ac7a7aeb3d9d` | Air package baseline |

To reproduce the comparison, fetch the three tags from the root of the Air repository. You can skip this step when building the package.

```sh
git fetch --depth=1 --no-tags https://github.com/QwenLM/qwen-code.git tag v0.22.2 tag v0.34.0
git fetch --depth=1 --no-tags https://github.com/DioNanos/qwen-code-termux.git tag v0.22.2-termux
git diff --stat v0.22.2 v0.22.2-termux
git diff v0.22.2 v0.22.2-termux -- packages/core/src packages/cli/src scripts
git diff v0.22.2 v0.34.0 -- packages/core/src/utils/getPty.ts packages/core/src/config/storage.ts scripts/prepare-package.js
```

## Runtime and data handling

- **Packaging.** The [builder](../tools/build.mjs) uses the compiled JavaScript and assets from the official npm release, including the web shell, generated UI, mem0, workers and WebAssembly files. It checks SHA-512 digests for both input archives and a SHA-256 digest for the native PTY module. Installation needs no dependency downloads or lifecycle scripts.
- **Terminal.** Air uses Node and Ink. Command lookup prefers the Termux `sh` and falls back to the Android system shell. If the bundled `@mmmbuto/node-pty-android-arm64@1.1.2` fails to load, upstream can still launch a child process. A single prompt can use pipes, so run `qwen-air --termux-doctor` to check the PTY directly.
- **First launch.** If `~/.qwen-air` does not exist and legacy data is available, running `qwen-air` interactively displays the session count and estimated space needed. Only `y` or `yes` starts the copy. Enter skips it. Ctrl-C or EOF cancels startup. Arguments, redirected streams and custom data locations suppress the prompt. The explicit `--termux-import` command remains available.
- **Data isolation.** The [importer](../runtime/import.mjs) copies settings and chat files into a temporary directory, verifies each file with SHA-256, preserves modification times and renames the directory into place. It refuses to merge an existing destination. Keys and hooks embedded in settings are copied. Separate OAuth credentials and live runtime state stay behind. The histories then evolve independently, although project settings may still be shared.
- **Local backups.** `qwen-air backup` reads the Air data directory by default. Some Android Node.js builds report ctime as birth time, which can make ordinary writes look like directory replacements. The [backup adapter](../runtime/backup.mjs) holds directory descriptors for each command or scheduled job and checks the device and inode. This prevents inode reuse while allowing directory contents to change. It holds staging directories only for the duration of each write. During initialization, it refreshes the repository marker from the open file handle and checks its size, modification time and link count.
- **Updates.** The `qwen-air` command coexists with `qwen`. Air disables upstream self-updates. Its [local updater](../runtime/update.mjs) installs a trusted archive into the original global npm prefix. It checks the package name, executable and a strictly newer `X.Y.Z-termux.N` version. It also verifies the checksum if an adjacent `.sha256` file is present.

## Rebuilding the package

Run these commands at the repository root with Node.js 22 or later, npm and tar. The first build downloads two pinned archives. Subsequent builds can use cached copies offline. To supply the originals yourself, set `QWEN_TARBALL` and `QWEN_PTY_TARBALL` to their respective file paths.

```sh
npm run build
npm test
```

The build writes `release/qwen-code-termux-air-0.34.0-termux.1.tgz` and a matching `.sha256` file. Inside the package, `termux-build.json` records the upstream version and modified modules. The [patch script](../tools/patch.mjs) locates changes in compiled JavaScript and stops if a required match is missing or ambiguous. Review version pins, digests, patch locations and native dependencies before changing upstream versions.

This build checks nine compiled version strings. Speech notifications share the main agent’s registration guard and stay disabled in SDK mode and subagents. The package retains the original Web Shell assets and their gzip and Brotli companions.

The [update script](../tools/updates/index.mjs) checks 15 patch locations. The daemon omits the optional self-update host, so it skips npm version leases and pruning. Air only accepts local upgrades even when imported settings enable automatic updates. Direct `cli.js` launches also clear inherited npm version pins. The [source patch](../tools/updates/upstream-v0.34.0.patch) documents the policy for review. The build patches the unpacked JavaScript directly.

## Verification and results

Run the end-to-end checks on Linux or WSL. The legacy test requires one additional npm archive. If you already have it, skip the download and set `QWEN_OLD_TARBALL` to its path.

```sh
node tests/e2e/smoke.mjs
node tests/e2e/upgrade.mjs
node tests/e2e/integrations.mjs

mkdir -p .cache/old
npm pack --ignore-scripts --pack-destination .cache/old @mmmbuto/qwen-code-termux@0.22.2-termux
node tests/e2e/smoke.mjs --legacy
```

| Area | Observed result |
| --- | --- |
| First launch | Unit tests for the public release covered consent, refusal, empty input, interruption, existing destinations and non-interactive calls. |
| Shell and search | The local mock model received real Bash output and file matches. JavaScript search found the test text with git, rg and grep absent from PATH. |
| Session recovery | The original port generated a session, then the test made copies for a total of 66 sessions across two projects. The current project listed 60. Resuming sent the prior exchange to the mock model and appended only to the Air copy. |
| Offline upgrade | Installation worked with an empty npm cache. The updater rejected the same version, a wrong package name and a wrong checksum, then accepted a newer test package. The original command and both settings files stayed intact. |
| Phone integration | The mock model saw the `tts_notification` declaration with speech enabled. Stand-in commands verified arguments for speech, clipboard and browser actions. |
| Local backups | With simulated Android timestamps, the CLI restored the Air `QWEN.md` and excluded the legacy copy and separate OAuth credentials. Replacing the snapshots directory at the original path caused the next read to fail. |
| Android arm64 | The local validation build ran native Termux programs under QEMU. Checks covered PTY input, output and resizing, offline npm upgrades and mock conversations. See the [ARM64 test report](arm-test.en.md) for exact builds and coverage. |

The Linux tests use a temporary home, simulated platform identifiers and a local model endpoint. The QEMU tests execute Android binaries. Neither setup covers device-specific SELinux restrictions, the Termux app UI, the system clipboard or a live cloud account.
