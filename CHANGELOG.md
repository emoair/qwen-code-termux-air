# 更新日志 · Changelog

[简体中文](README.md) · [English](README.en.md) · [GitHub Releases](https://github.com/emoair/qwen-code-termux-air/releases)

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
