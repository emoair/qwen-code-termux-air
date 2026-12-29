# Android arm64 user-space tests

[简体中文](arm-test.md) · [Porting and testing](porting.en.md) · [Releases](https://github.com/emoair/qwen-code-termux-air/releases)

## `0.34.0-termux.1` · 2026-12-29

QEMU ran Android arm64 Termux Node.js 24.24.0, npm 12.2.3 and Bash. The tested archive was `qwen-code-termux-air-0.34.0-termux.1.tgz` with SHA-256 [`d57997d87bba3923ebfb0bcdcbf78c08a8210aa0214f58f65e8adc5c126d202d`](releases/v0.34.0-termux.1.sha256).

| Check | Observed result |
| --- | --- |
| Offline upgrade | Running `qwen-air update` from `0.31.1-termux.1` installed the expected version. The SHA-256 digests of both settings files, the Air test transcript and the original `qwen` command stayed unchanged. |
| Local backup | Both tmpfs and ext4 reproduced the change in reported directory birth time on writes. With the fix, `backup init`, `create` and `restore` completed on both filesystems. The restored `QWEN.md` matched the Air file byte for byte. The legacy copy and separate OAuth credentials were excluded. Android restoration is non-atomic and requires a new directory. |
| Native terminal and update policy | Diagnostics reported `mmmbuto-android-arm64`, `tty: true` and `autoUpdate: false`. Bash read `from-node` and resized from 27 rows by 82 columns to 37 by 103. Without a local archive, the updater exited with code 1 and printed offline installation instructions. |
| Interactive startup | Even with `QWEN_TUI_RENDERER=opentui`, Air used Ink and displayed the model and approval mode. Ctrl+C at the import prompt exited with code 130 without creating the Air data directory. |
| Local model simulation | Four requests verified shell output, JavaScript search without rg and speech tool registration. The CLI printed `OK`, saved a chat and left the original settings unchanged. |

Tests ran in an isolated network namespace. Physical devices, the system clipboard, cloud sign-in and OSS were outside the test scope.

## `0.31.1-termux.1` · 2026-12-26

QEMU ran Android arm64 Termux Node.js 24.24.0, npm 12.2.3 and Bash. The tested archive was `qwen-code-termux-air-0.31.1-termux.1.tgz` with SHA-256 [`eb9c8bd8104197bbdfbfeedba9764ed9e7914059d9c95aac1bac610dfaf32015`](releases/v0.31.1-termux.1.sha256).

| Check | Observed result |
| --- | --- |
| Offline upgrade | Installed `0.30.9-termux.1` in an isolated prefix, then used its `qwen-air update` command. Both settings files, the Air chat file and the original `qwen` command retained their SHA-256 hashes. |
| Update policy | With stale version variables, `--version` printed `0.31.1-termux.1`. Diagnostics reported `autoUpdate: false` even with updates enabled in the test settings. Bare `update` printed offline instructions and exited with code 1. |
| Native terminal | Diagnostics reported `mmmbuto-android-arm64` and `tty: true`. Bash read `from-node`, reported a resize from 27 rows by 82 columns to 37 by 103 and exited successfully after printing `pty-ok`. |
| Interactive startup | Ctrl+C at the import prompt exited with code 130 without creating the Air data directory. In a separate network-isolated run with `QWEN_TUI_RENDERER=opentui`, the Ink welcome screen showed the test model and approval mode. |
| Local model simulation | Four requests verified shell output, JavaScript search without rg and the opt-in speech tool declaration. The CLI printed `OK`, saved a chat and left the original settings unchanged. |

These user-space tests exclude device SELinux policies, phone integrations and cloud sign-in.

## `0.30.9-termux.1` · 2026-12-22

The QEMU environment described below ran Termux Node.js 24.24.0, npm 12.2.3 and Bash. The tested archive was `qwen-code-termux-air-0.30.9-termux.1.tgz` with SHA-256 [`f6e067aa86add4042dea478f2bf4b8b913dd76583539e13bc2ad84e9e70259ce`](releases/v0.30.9-termux.1.sha256).

| Check | Observed result |
| --- | --- |
| Upgrade | Installed the previous public release `0.30.1-termux.2` offline in an isolated npm prefix, then used its `qwen-air update` command to install the new archive. Both test settings files, the Air chat file and the original `qwen` command retained their SHA-256 hashes. |
| Commands and diagnostics | With stale version variables set, `--version` printed `0.30.9-termux.1`. Help showed local upgrade instructions. Bare `update` requested a local archive and exited with code 1. The doctor reported `mmmbuto-android-arm64`, `tty: true` and `autoUpdate: false`. |
| Native PTY | Bash read `from-node` from the terminal. The dimensions reported by `stty size` changed from 27 rows by 82 columns to 37 by 103. Bash printed `pty-ok` and exited normally. |
| Model calls | Four local requests confirmed shell output, JavaScript search results and the opt-in speech tool declaration. The CLI returned `OK`, saved a new chat and preserved the legacy settings. No phone speech service was used. |
| First launch | A separate test home triggered the bilingual import prompt. Ctrl+C exited with code 130 and left `~/.qwen-air` absent. |

## First public release · `0.30.1-termux.2`

The public release passed offline upgrade, native PTY, first-launch prompt and local tool tests with Android arm64 Termux binaries under QEMU. The tested archive was `qwen-code-termux-air-0.30.1-termux.2.tgz`, with SHA-256 digest `d92c728359ac92d2a3e5cd5e768307588494917a4435e3153de9dbe7857253d1`.

| Check | Observed result |
| --- | --- |
| Upgrade from the qualification build | An existing `0.30.1-termux.1` installation ran `qwen-air update` with the public release archive as its argument. Termux npm 12.2.3 completed the upgrade. Marker files in both the legacy and Air data directories retained their hashes. |
| Startup and diagnostics | `qwen-air --version` printed `0.30.1-termux.2` and `--help` exited successfully. The `--termux-doctor` check reported Android arm64, Node.js 24.24.0, `mmmbuto-android-arm64`, `tty: true` and `autoUpdate: false`. |
| First launch | Running `qwen-air` interactively displayed the import prompt in Chinese and English. Pressing `Ctrl+C` exited with status 130 and left the Air data directory absent. |
| Import confirmation | A separate terminal test exercised the importer from the release archive. Pressing Enter skipped the copy. Typing `yes` produced matching copies of the settings and chat files and excluded runtime state and separate credential files. Keys embedded in settings are copied with that file. |
| Prompt and tool calls | Over four requests, the local mock server received actual shell output and JavaScript search results. The `-p` command printed `OK`. Air recorded one new session and left the legacy test settings unchanged. |

The qualification build sections below identify which earlier builds covered PTY resizing and bulk session recovery.

## Test environment and scope

QEMU 6.2 ran Android arm64 binaries in user mode under WSL 2. The Termux build of Node.js reported `android` and `arm64` directly. The tests did not override either value.

| Component | Version or source |
| --- | --- |
| JavaScript runtime | Termux Node.js 24.24.0, N-API 10, npm 12.2.3 |
| Shell and pseudoterminal | Termux Bash 5.3.20, `@mmmbuto/node-pty-android-arm64@1.1.2` |
| Android dynamic linker and system libraries | `linker64` and Bionic from the AOSP Runtime APEX, `liblog.so` from the AOSP SDK |
| Host | The WSL 2 Linux kernel provided the pseudoterminal. The host supplied `stty` and `tar`. |

Wrapper scripts launched Node.js and Bash through QEMU. Startup produced a warning because the emulator lacked the linker configuration normally generated by Android.

**Physical device testing is still needed.** The tests did not cover an Android device kernel, SELinux policies, the Termux interface or touch controls, the system clipboard, speech services, or mobile networking. They used isolated temporary data and a local mock server. They accessed no personal sessions or live cloud model accounts.

## Qualification build · `0.30.1-termux.1`

The following results apply to the internal qualification archive `qwen-code-termux-air-0.30.1-termux.1.tgz`. Its SHA-256 digest was `6728975259cc0468439e08562564ce7a896030ae8a6bc048f022d856eaf8b17b`.

| Check | Observed result |
| --- | --- |
| Offline npm upgrade | A local archive replaced a test package with the same name and version `0.30.1-termux.0` in an isolated global npm prefix. npm reported `changed 1 package`. The old test file disappeared, the command remained `qwen-air`, and the install added no `qwen` command. |
| Startup and version | With `0.22.2-termux` in inherited environment variables, `qwen-air --version` still printed `0.30.1-termux.1`. The `--help` command exited successfully and diagnostics reported `autoUpdate: false`. |
| Local update command | A separate installation used a `0.30.1-termux.0` test package with the same updater. Running `qwen-air update` with the local archive and its adjacent SHA-256 file installed `0.30.1-termux.1`. Marker files in both the legacy and Air data directories retained their hashes. Without an archive argument, the command displayed offline update instructions and exited with status 1. |
| Native PTY | `qwen-air --termux-doctor` reported `mmmbuto-android-arm64` for `ptyBackend` and `true` for `tty`. The native module's SHA-256 digest was `660a3025230f6035b7b8c000e8cca6ca3992bedaa05f7b165e7c3a5f1ae8ec8a`. |
| Interactive PTY | Bash passed `test -t` for both stdin and stdout. After a resize, `stty size` changed from 27 rows by 82 columns to 37 rows by 103 columns. Bash read the text sent by Node.js, printed `pty-ok`, and exited with status 0. |
| Noninteractive prompt | An OpenAI-compatible mock server listened only on the loopback interface and used a test key. After four requests, `-p` printed `OK`. Air recorded one new session and left the legacy test configuration unchanged. |
| Shell and search tools | The mock server received the actual shell output `TestShellPass` and exit code 0 in a subsequent request. With `git`, `rg`, and `grep` absent from `PATH`, the search tool still returned the expected match from `sample.txt`. |
| Manual import | `--termux-import` copied 66 test sessions and one settings file. All 67 files matched their originals byte for byte. Modification times differed by less than one millisecond. |

### Legacy session recovery · Earlier `.1` build

The recovery test used another archive with the same version number and SHA-256 digest `424ae3077bfa43e4c8d60d8df92acfb9916a7b21c3c910fbeee1959ff288784e`. The later build in the table added modification-time preservation. The file content and timestamp checks ran again on that build.

1. The original `@mmmbuto/qwen-code-termux@0.22.2-termux` package recorded one test session against the local mock server. The test created 65 copies with distinct session IDs, placing 60 sessions in the current project and six in a second project.
2. After all 66 sessions were imported, the current project listed the expected 60.
3. Resuming the original test session sent both the earlier user message and the assistant reply to the mock server. Only the Air copy received the new message. The legacy test session and settings stayed unchanged.

The prompt and recovery checks adapted the [end-to-end tests](../tests/e2e/smoke.mjs) to launch Termux Node.js through QEMU while retaining network restrictions. The legacy launcher restarts Node.js, so only the legacy test process redirected `process.execPath` to the QEMU wrapper.
