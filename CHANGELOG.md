# 更新日志 · Changelog

[简体中文](README.md) · [English](README.en.md) · [GitHub Releases](https://github.com/emoair/qwen-code-termux-air/releases)

## [0.34.0-termux.1](https://github.com/emoair/qwen-code-termux-air/releases/tag/v0.34.0-termux.1) · 2026-12-29

- 跟进 [Qwen Code v0.34.0](https://github.com/QwenLM/qwen-code/releases/tag/v0.34.0)，包含终端嵌套子代理的审批修复和单次命令的退出状态改进。终端还会[按模型记住推理强度](https://github.com/QwenLM/qwen-code/pull/20735)。
- 支持 `qwen-air backup` 本地加密备份。修复部分 Termux Node.js 环境在写入文件后误报备份目录被替换的问题，保留目录身份检查。请在支持硬链接的私有目录中备份，并单独保存恢复密钥。
- 适配新版工作进程的编译缓存逻辑，仍只通过本地安装包升级。

- Based on [Qwen Code v0.34.0](https://github.com/QwenLM/qwen-code/releases/tag/v0.34.0). This release fixes approval prompts for nested subagents, improves one-shot exit status reporting and [remembers reasoning effort per model](https://github.com/QwenLM/qwen-code/pull/20735).
- Use `qwen-air backup` for encrypted local backups. Air now handles changing birth times on Termux Node.js builds while still checking directory identity. Choose a private location that supports hard links and save the recovery key separately.
- Preserves the new worker compile cache behavior and keeps upgrades local.

## [0.31.1-termux.1](https://github.com/emoair/qwen-code-termux-air/releases/tag/v0.31.1-termux.1) · 2026-12-26

- 跟进 [Qwen Code v0.31.1](https://github.com/QwenLM/qwen-code/releases/tag/v0.31.1)。终端可显示订阅周用量，并采用模型默认的推理强度。
- 包含 [v0.31.0](https://github.com/QwenLM/qwen-code/releases/tag/v0.31.0) 的弱网断流恢复和 AUTO 审批变更。工具读取工作区外的路径需要手动确认，非交互运行时会拒绝该请求。
- Air 继续使用本地包升级。守护进程不再登记或清理上游 npm 托管版本，直接运行 `cli.js` 也会忽略继承的版本锁定信息。

- Based on [Qwen Code v0.31.1](https://github.com/QwenLM/qwen-code/releases/tag/v0.31.1). The CLI can show weekly subscription usage and respects the model’s default reasoning effort.
- Includes stream recovery on weak connections and the [v0.31.0](https://github.com/QwenLM/qwen-code/releases/tag/v0.31.0) AUTO approval changes. Reading paths outside the workspace requires confirmation. Non-interactive runs decline those requests.
- Air keeps upgrades local. The daemon skips upstream npm version leases and pruning. Direct `cli.js` launches also ignore inherited version pins.

## [0.30.9-termux.1](https://github.com/emoair/qwen-code-termux-air/releases/tag/v0.30.9-termux.1) · 2026-12-22

- 跟进 [Qwen Code v0.30.9](https://github.com/QwenLM/qwen-code/releases/tag/v0.30.9)，包含 HTTP 429 重试修复。终端模型选择器现在支持[按 `/` 搜索模型](https://github.com/QwenLM/qwen-code/pull/21075)。
- 适配上游的后台更新检查和工具注册流程。Air 仍只用本地包升级，语音通知仍需手动开启。
- 在 Android arm64 用户态验证了从 `0.30.1-termux.2` 原位升级，沿用已有设置和会话。

- Based on [Qwen Code v0.30.9](https://github.com/QwenLM/qwen-code/releases/tag/v0.30.9), including the HTTP 429 retry fix. Press [`/` in the terminal model picker](https://github.com/QwenLM/qwen-code/pull/21075) to search by model ID, name or provider.
- Adapted the daemon update checks and tool registration to the new upstream code. Upgrades remain local and speech notifications remain opt-in.
- Verified an in-place upgrade from `0.30.1-termux.2` in Android arm64 user space with settings and session data preserved.

## [0.30.1-termux.2](https://github.com/emoair/qwen-code-termux-air/releases/tag/v0.30.1-termux.2) · 2026-12-15

**首个公开版本**，基于 [Qwen Code v0.30.1](https://github.com/QwenLM/qwen-code/tree/v0.30.1)。

- 首次交互启动检测旧设置和会话，并显示复制所需空间。确认后复制模型配置和会话并逐个校验。直接回车即可跳过。
- 支持早期 Air 版本在原安装位置离线升级。原版 `qwen` 可与 `qwen-air` 共存。
- 提供中英文文档、SHA-256 文件和可复现的 Linux 发布流程。

**First public release**, based on [Qwen Code v0.30.1](https://github.com/QwenLM/qwen-code/tree/v0.30.1).

- Detect legacy settings and sessions on first interactive launch and show the required disk space. Confirm to copy and verify model settings and sessions, or press Enter to skip.
- Upgrade earlier Air builds in place from a local archive. The original `qwen` can coexist with `qwen-air`.
- Ship bilingual guides, a SHA-256 checksum and a reproducible Linux release workflow.

## 0.30.1-termux.1 · 2026-12-15

内部验证版。接续 [DioNanos/qwen-code-termux v0.22.2-termux](https://github.com/DioNanos/qwen-code-termux/tree/v0.22.2-termux)，加入离线打包、Android PTY、独立数据目录、显式导入和本地更新。

Internal validation build. Continued the work of [DioNanos/qwen-code-termux v0.22.2-termux](https://github.com/DioNanos/qwen-code-termux/tree/v0.22.2-termux) with offline packaging, Android PTY, a separate data directory, explicit import and local upgrades.
