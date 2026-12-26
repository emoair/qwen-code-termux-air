# Qwen Code Termux Air

[简体中文](README.md) · **English**　|　[Latest release](https://github.com/emoair/qwen-code-termux-air/releases/latest) · [Changelog](CHANGELOG.md) · [Build and test](docs/porting.en.md)

Run Qwen Code in Termux on Android arm64. One offline npm archive includes the CLI, UI assets and a native PTY. Start it with `qwen-air`. Your existing `qwen` command stays available.

**Current version**　`0.31.1-termux.1`, based on upstream `v0.31.1`. This is an independent community port.

[Download .tgz](https://github.com/emoair/qwen-code-termux-air/releases/download/v0.31.1-termux.1/qwen-code-termux-air-0.31.1-termux.1.tgz) · [SHA-256 checksum](https://github.com/emoair/qwen-code-termux-air/releases/download/v0.31.1-termux.1/qwen-code-termux-air-0.31.1-termux.1.tgz.sha256)

## Credits and lineage

Thank you to [@QwenLM](https://github.com/QwenLM) and [@DioNanos](https://github.com/DioNanos). Air continues the work of keeping recent Qwen Code releases usable on phones after the original Termux port reached end of life.

| Project | What Air builds on |
| --- | --- |
| [QwenLM/qwen-code](https://github.com/QwenLM/qwen-code/tree/v0.31.1) | The official `0.31.1` npm distribution provides the CLI, tools and UI assets. |
| [DioNanos/qwen-code-termux](https://github.com/DioNanos/qwen-code-termux/tree/v0.22.2-termux) | The original port was based on upstream [v0.22.2](https://github.com/QwenLM/qwen-code/tree/v0.22.2). Air carries forward the Android adaptations from its final `0.22.2-termux` release with a new launcher, packaging process and updater. |
| [DioNanos/node-pty-android-arm64](https://github.com/DioNanos/node-pty-android-arm64) | Air ships [@mmmbuto/node-pty-android-arm64 1.1.2](https://www.npmjs.com/package/@mmmbuto/node-pty-android-arm64/v/1.1.2) for interactive shells. |

## Install

Requires Android arm64, Termux, Bash, Node.js 22 or later, npm and tar. The download commands use curl and sha256sum. Cloud models still require network access and credentials.

**1. Download and verify.** If you transferred both files from another device, run just the last line in their directory.

```sh
v=0.31.1-termux.1
pkg="qwen-code-termux-air-$v.tgz"
base="https://github.com/emoair/qwen-code-termux-air/releases/download/v$v"
curl -fLO "$base/$pkg" && curl -fLO "$base/$pkg.sha256"
sha256sum -c qwen-code-termux-air-0.31.1-termux.1.tgz.sha256
```

**2. Once the checksum reports OK, choose one installation method.**

For a first install, including a move from the original Termux port, run the following commands. You can keep your previous installation.

```sh
npm install -g --offline --ignore-scripts --no-audit --no-fund ./qwen-code-termux-air-0.31.1-termux.1.tgz
qwen-air --version
qwen-air
```

**Already using an older Air build?** Close active Air sessions and upgrade in place. The updater checks the package name, version and adjacent checksum file when present. It keeps the existing npm prefix, settings and sessions. No repeat import is needed.

```sh
qwen-air update ./qwen-code-termux-air-0.31.1-termux.1.tgz
```

The updater accepts a newer local Air archive only. You can also repeat the npm install command with the same prefix. Upstream self-updates are disabled. Get new builds from [Releases](https://github.com/emoair/qwen-code-termux-air/releases).

## First launch and migration

Close your old sessions and run **`qwen-air`** with no arguments in a terminal. If `~/.qwen-air` does not exist yet and Air finds settings or chats in `~/.qwen`, it shows the chat count and estimated disk space before asking whether to import.

- **Type `y`** to copy all of `settings.json`, including model, provider and endpoint settings, plus chat transcripts and JSON sidecars for each project. Air verifies every copy with SHA-256 and preserves modification times. Settings can include keys and hooks. Only import trusted files.
- **Press Enter** to start with fresh settings. Press Ctrl+C to quit and decide later.
- **Existing Air data is never overwritten by the importer.** Non-interactive commands skip the prompt. You can also explicitly run `qwen-air --termux-import` before first launch.

The old CLI defaults to `~/.qwen` and Air to `~/.qwen-air`. The copies evolve independently. Keep a separate off-device backup. The importer excludes standalone OAuth tokens, extensions, live runtime state and update caches. Keep any required environment variables available. Some providers may require a new login.

Exported `QWEN_HOME` or `QWEN_RUNTIME_DIR` values override the defaults. Run `unset QWEN_HOME QWEN_RUNTIME_DIR` in your current shell first if you want the isolation described above. Project-local `.qwen/` and environment files can still be read.

## Checks and limitations

- Run `qwen-air --termux-doctor` to check Bash and the PTY locally. Look for `"ptyBackend": "mmmbuto-android-arm64"` and `"tty": true`.
- Sessions are grouped by working directory. Run `qwen-air sessions list --limit 128` or `qwen-air --resume` from the original project directory.
- Air uses Node and Ink. Search and session scanning can fall back to JavaScript. Bun, OpenTUI, sharp, desktop audio packages and Linux sandbox helpers are omitted.
- Optional speech requires Termux:API and its command-line tools. Start with `QWEN_AIR_TTS=1 qwen-air`. Clipboard and browser support use `termux-clipboard-set` and `termux-open-url`.
- The [Android ARM64 test report](docs/arm-test.en.md) covers QEMU user mode and a local mock model endpoint. Physical phones, cloud authentication and Android system integrations still need device testing.

## License

[Apache-2.0](LICENSE). See [NOTICE](NOTICE) for attribution. The bundled Android PTY component ships with its original MIT license.
