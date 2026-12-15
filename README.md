# Qwen Code Termux Air

**简体中文** · [English](README.en.md)　|　[最新发布](https://github.com/emoair/qwen-code-termux-air/releases/latest) · [更新日志](CHANGELOG.md) · [构建与验证](docs/移植与验证.md)

在 Android arm64 的 Termux 里运行 Qwen Code。一个离线 npm 包里包含命令行、界面资源和原生 PTY。安装后用 `qwen-air` 启动，原来的 `qwen` 仍然可用。

**当前版本**　`0.30.1-termux.2`，基于官方 `v0.30.1`。这是社区维护的独立移植版。

[下载 .tgz](https://github.com/emoair/qwen-code-termux-air/releases/download/v0.30.1-termux.2/qwen-code-termux-air-0.30.1-termux.2.tgz) · [SHA-256 校验文件](https://github.com/emoair/qwen-code-termux-air/releases/download/v0.30.1-termux.2/qwen-code-termux-air-0.30.1-termux.2.tgz.sha256)

## 从哪里接续

感谢 [@QwenLM](https://github.com/QwenLM) 和 [@DioNanos](https://github.com/DioNanos)。我们希望在原移植项目停止维护后，仍能在手机上继续使用新版 Qwen Code。

| 项目 | Air 使用的版本与工作 |
| --- | --- |
| [QwenLM/qwen-code](https://github.com/QwenLM/qwen-code/tree/v0.30.1) | 使用官方 `0.30.1` 的 npm 发行物作为构建基线，保留 CLI、工具和界面资源 |
| [DioNanos/qwen-code-termux](https://github.com/DioNanos/qwen-code-termux/tree/v0.22.2-termux) | 原版以官方 [v0.22.2](https://github.com/QwenLM/qwen-code/tree/v0.22.2) 为基础。Air 接续其最后一版 `0.22.2-termux` 的 Android 适配思路，重做了启动、打包和更新流程 |
| [DioNanos/node-pty-android-arm64](https://github.com/DioNanos/node-pty-android-arm64) | 内置 [@mmmbuto/node-pty-android-arm64 1.1.2](https://www.npmjs.com/package/@mmmbuto/node-pty-android-arm64/v/1.1.2)，供交互式 Shell 使用 |

## 安装

需要 Android arm64、Termux、Bash、Node.js 22 或更高版本、npm 和 tar。下面的下载命令还会用到 curl 和 sha256sum。使用云端模型仍需网络和相应的账号或密钥。

**1. 下载并校验。** 如果从其他设备传入了这两个文件，可以直接在文件所在目录执行最后一行。

```sh
v=0.30.1-termux.2
pkg="qwen-code-termux-air-$v.tgz"
base="https://github.com/emoair/qwen-code-termux-air/releases/download/v$v"
curl -fLO "$base/$pkg" && curl -fLO "$base/$pkg.sha256"
sha256sum -c qwen-code-termux-air-0.30.1-termux.2.tgz.sha256
```

**2. 校验显示 OK 后，选择一种安装方式。**

首次安装 Air，或从原作者的 `qwen` 迁移，运行以下命令。无需卸载旧版。

```sh
npm install -g --offline --ignore-scripts --no-audit --no-fund ./qwen-code-termux-air-0.30.1-termux.2.tgz
qwen-air --version
qwen-air
```

**已安装较早的 Air 版**可以直接原位升级。先退出正在运行的 Air 会话，然后运行下面的命令。程序会检查包名、版本和旁边的同名校验文件（若存在），沿用原 npm 安装位置。配置与会话保留，无需再次导入。

```sh
qwen-air update ./qwen-code-termux-air-0.30.1-termux.2.tgz
```

更新命令仅接受更高版本的本地 Air 包。也可以在同一 npm 前缀下重复安装命令。Air 关闭了上游自动更新，后续版本从 [Releases](https://github.com/emoair/qwen-code-termux-air/releases) 下载。

## 首次启动与迁移

在 Termux 直接运行 **`qwen-air`**。如果 `~/.qwen-air` 尚不存在，且 `~/.qwen` 中有可导入的设置或会话，程序会显示会话数和预计占用空间，询问是否迁移。请先退出旧会话。

- **输入 `y`** 复制整份 `settings.json`（含模型、服务商和接口配置）及各项目的会话记录和 JSON 附属文件。复制后逐文件校验 SHA-256，并保留修改时间。设置可能含密钥和钩子，只导入可信配置。
- **直接回车** 跳过复制，开始使用全新配置。想稍后再决定可按 Ctrl+C 退出。
- **已有 Air 数据时不会覆盖。** 非交互命令不会提问。首次启动前也可以用 `qwen-air --termux-import` 明确要求复制。

默认情况下，旧版继续使用 `~/.qwen`，Air 使用 `~/.qwen-air`。两份数据以后各自独立，同一台手机上的副本不能替代异地备份。导入不复制独立 OAuth 令牌、扩展、运行状态或更新缓存。外部环境变量仍需可用，部分认证方式可能需要重新登录。

如果曾导出 `QWEN_HOME` 或 `QWEN_RUNTIME_DIR`，它们会覆盖默认目录。如需上述隔离效果，请在当前 Shell 先运行 `unset QWEN_HOME QWEN_RUNTIME_DIR`。项目自身的 `.qwen/` 和环境文件仍可能被读取。

## 检查与限制

- `qwen-air --termux-doctor` 在本地检查 Bash 和 PTY。成功时会显示 `"ptyBackend": "mmmbuto-android-arm64"` 和 `"tty": true`。
- 会话按工作目录分组。在原项目目录执行 `qwen-air sessions list --limit 128` 或 `qwen-air --resume`。
- 使用 Node 和 Ink。缺少原生搜索或会话扫描程序时可回退到 JS。未捆绑 Bun、OpenTUI、sharp、桌面音频组件或 Linux 沙箱。
- 可选语音通知需 Termux:API 及其命令行工具，使用 `QWEN_AIR_TTS=1 qwen-air` 开启。剪贴板和浏览器可调用 `termux-clipboard-set` 和 `termux-open-url`。
- [Android ARM64 测试记录](docs/arm-test.md) 来自 QEMU 用户态与本地模拟模型服务。不同手机、真实云端认证及系统集成功能仍需真机验证。

## 许可证

本项目采用 [Apache-2.0](LICENSE)。原作者署名见 [NOTICE](NOTICE)。内置的 Android PTY 组件使用 MIT 许可证，安装包中保留了原文。
