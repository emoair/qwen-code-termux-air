# Android arm64 用户态验证

[English](arm-test.en.md) · [移植与验证](移植与验证.md) · [发布包](https://github.com/emoair/qwen-code-termux-air/releases)

## `0.34.0-termux.1` · 2026-12-29

在 QEMU 中运行 Android arm64 的 Termux Node.js 24.24.0、npm 12.2.3 和 Bash。测试包为 `qwen-code-termux-air-0.34.0-termux.1.tgz`，SHA-256 为 [`d57997d87bba3923ebfb0bcdcbf78c08a8210aa0214f58f65e8adc5c126d202d`](releases/v0.34.0-termux.1.sha256)。

| 检查项 | 观察结果 |
| --- | --- |
| 离线升级 | 从 `0.31.1-termux.1` 执行 `qwen-air update` 后，版本号正确。新旧配置、Air 测试会话和旧命令 `qwen` 的 SHA-256 保持不变。 |
| 本地备份 | 在 tmpfs 和 ext4 上复现了写入文件后目录创建时间跟着变的问题。修复后，两处均完成 `backup init`、`create`、`restore`，恢复的 `QWEN.md` 与 Air 原文件逐字节一致，未恢复旧版同名文件或独立 OAuth 凭据。Android 恢复过程不保证原子性，需使用新目录。 |
| 原生终端和更新策略 | 自检报告 `mmmbuto-android-arm64`、`tty: true`、`autoUpdate: false`。Bash 读回 `from-node`，窗口从 27 行 82 列变为 37 行 103 列。未提供本地包时，更新命令返回 1 并给出离线安装说明。 |
| 交互启动 | 传入 `QWEN_TUI_RENDERER=opentui` 后，Air 仍用 Ink 显示模型名和审批模式。首次导入提示可用 Ctrl+C 取消，返回 130 且未创建 Air 数据目录。 |
| 本地模拟问答 | 四次请求验证了 Shell 输出、无 rg 时的 JavaScript 搜索和语音工具注册。命令返回 `OK` 并保存一条会话，原设置未改变。 |

测试在隔离网络中运行。未覆盖实体手机、系统剪贴板、云端登录或 OSS。

## `0.31.1-termux.1` · 2026-12-26

在 QEMU 中使用 Android arm64 的 Termux Node.js 24.24.0、npm 12.2.3 和 Bash。测试包为 `qwen-code-termux-air-0.31.1-termux.1.tgz`，SHA-256 为 [`eb9c8bd8104197bbdfbfeedba9764ed9e7914059d9c95aac1bac610dfaf32015`](releases/v0.31.1-termux.1.sha256)。

| 检查项 | 观察结果 |
| --- | --- |
| 离线升级 | 在独立目录安装 `0.30.9-termux.1`，再用该版的 `qwen-air update` 升级。两份测试配置、Air 会话和旧命令 `qwen` 的 SHA-256 不变。 |
| 更新策略 | 继承旧版环境变量时，`--version` 正确输出 `0.31.1-termux.1`。测试配置开启了自动更新，自检仍显示 `autoUpdate: false`。不带参数的 `update` 给出离线升级说明，返回 1。 |
| 原生终端 | 自检显示 `mmmbuto-android-arm64` 和 `tty: true`。Bash 读回 `from-node`，窗口从 27 行 82 列变为 37 行 103 列，输出 `pty-ok` 后正常退出。 |
| 交互启动 | 首次导入提示可用 Ctrl+C 取消，返回 130 且未创建数据目录。另在隔离网络中设置 `QWEN_TUI_RENDERER=opentui`，验证 Air 仍能用 Ink 显示欢迎界面、测试模型名和审批模式提示。 |
| 本地模拟问答 | 四次请求验证了 Shell 输出、无 rg 时的 JavaScript 搜索和可选语音工具声明。命令返回 `OK`，保存一条新会话，原设置未改变。 |

以上为用户态验证，未覆盖真机的 SELinux、系统集成或云端登录。

## `0.30.9-termux.1` · 2026-12-22

在下述 QEMU 环境中运行 Termux Node.js 24.24.0、npm 12.2.3 和 Bash。测试归档为 `qwen-code-termux-air-0.30.9-termux.1.tgz`，SHA-256 为 [`f6e067aa86add4042dea478f2bf4b8b913dd76583539e13bc2ad84e9e70259ce`](releases/v0.30.9-termux.1.sha256)。

| 检查项 | 观察结果 |
| --- | --- |
| 原位升级 | 在隔离的 npm 前缀离线安装上一版公开包 `0.30.1-termux.2`，再由旧版 `qwen-air update` 安装本地新包。两份测试设置、Air 会话文件和原命令 `qwen` 的 SHA-256 均未改变。 |
| 命令与自检 | 保留旧版环境变量时 `--version` 仍显示 `0.30.9-termux.1`。`--help` 展示离线升级方法，无参数 `update` 返回 1 并提示提供本地归档。自检报告 `mmmbuto-android-arm64`、`tty: true` 和 `autoUpdate: false`。 |
| 原生 PTY | Bash 从终端读回 `from-node`。`stty size` 从 27 行 82 列变为 37 行 103 列，返回 `pty-ok` 并正常退出。 |
| 模拟问答 | 四次本地请求中验证了实际 Shell 输出、JavaScript 搜索结果和开启语音后的工具声明。命令返回 `OK`，生成一个新会话，旧设置保持不变。未调用手机语音服务。 |
| 首次启动 | 在单独的测试目录检测到旧设置后出现中英双语导入提示。按 Ctrl+C 后退出码为 130，未创建 `~/.qwen-air`。 |

## 首个公开版 · `0.30.1-termux.2`

在 QEMU 中运行 Termux 的 Android arm64 程序，公开版通过了离线升级、原生 PTY、首次导入提示和本地工具调用测试。测试包为 `qwen-code-termux-air-0.30.1-termux.2.tgz`，SHA-256 为 `d92c728359ac92d2a3e5cd5e768307588494917a4435e3153de9dbe7857253d1`。

| 检查项 | 观察结果 |
| --- | --- |
| 从内部验证版升级 | 在已安装 `0.30.1-termux.1` 的目录中运行 `qwen-air update`，将公开版归档作为参数传入。Termux 的 npm 12.2.3 完成升级，旧版和 Air 数据目录中的标记文件哈希均未变化。 |
| 启动与自检 | `qwen-air --version` 输出 `0.30.1-termux.2`，`--help` 正常退出。`--termux-doctor` 报告 Android arm64、Node.js 24.24.0、`mmmbuto-android-arm64`、`tty: true` 和 `autoUpdate: false`。 |
| 首次启动提示 | 在交互终端运行 `qwen-air`，出现中英双语导入提示。按 `Ctrl+C` 后程序以状态码 130 退出，没有创建 Air 数据目录。 |
| 导入确认 | 在终端中单独测试发布包内的导入模块。直接按回车会跳过复制。输入 `yes` 后，设置和会话副本与原件一致，运行状态文件和独立凭据文件未复制。设置文件内嵌的密钥会随设置一起复制。 |
| 问答与工具调用 | 本地模拟服务在四次请求中收到了实际 Shell 输出和 JavaScript 搜索结果。`-p` 最终输出 `OK`。Air 写入了一个新会话，旧版测试设置保持不变。 |

下文另列内部验证版的 PTY 缩放和批量会话恢复测试，以区分不同构建的覆盖范围。

## 测试环境与范围

在 WSL 2 中使用 QEMU 6.2 用户模式运行 Android arm64 二进制文件。Termux 版 Node.js 直接报告 `android` 和 `arm64`，测试没有改写这两个值。

| 组件 | 版本或来源 |
| --- | --- |
| JavaScript 运行时 | Termux Node.js 24.24.0，N-API 10，npm 12.2.3 |
| Shell 与伪终端 | Termux Bash 5.3.20，`@mmmbuto/node-pty-android-arm64@1.1.2` |
| Android 动态链接器与系统库 | AOSP Runtime APEX 中的 `linker64` 和 Bionic，AOSP SDK 中的 `liblog.so` |
| 宿主环境 | WSL 2 的 Linux 内核提供伪终端，宿主机提供 `stty` 和 `tar` |

Node.js 和 Bash 通过启动脚本进入 QEMU。由于模拟环境中缺少 Android 系统生成的链接器配置，启动时有相关警告。

**真机验证仍有必要。** 此环境未覆盖 Android 设备内核、SELinux 策略、Termux 界面和触控操作、系统剪贴板、语音服务或移动网络。测试使用隔离的临时数据和本地模拟服务，没有访问个人会话，也没有登录云端模型服务。

## 内部验证版 · `0.30.1-termux.1`

以下结果来自内部验证包 `qwen-code-termux-air-0.30.1-termux.1.tgz`。该包的 SHA-256 为 `6728975259cc0468439e08562564ce7a896030ae8a6bc048f022d856eaf8b17b`。

| 检查项 | 观察结果 |
| --- | --- |
| 离线覆盖安装 | 在独立的 npm 全局安装目录中，用本地归档覆盖同名的 `0.30.1-termux.0` 测试包。npm 报告 `changed 1 package`。旧测试文件已移除，命令仍为 `qwen-air`，没有创建 `qwen`。 |
| 启动与版本 | 即使环境变量中保留旧版号 `0.22.2-termux`，`qwen-air --version` 仍输出 `0.30.1-termux.1`。`--help` 正常退出，自检报告 `autoUpdate: false`。 |
| 本地更新命令 | 在另一个独立安装目录中，用相同更新器制作 `0.30.1-termux.0` 测试包。向 `qwen-air update` 提供本地归档，旁边放置配套的 SHA-256 文件，更新后版本为 `0.30.1-termux.1`。旧版和 Air 数据目录中的标记文件哈希均未变化。不指定归档时，命令显示离线更新说明并以状态码 1 退出。 |
| 原生 PTY | `qwen-air --termux-doctor` 报告 `ptyBackend` 为 `mmmbuto-android-arm64`，`tty` 为 `true`。原生模块 SHA-256 为 `660a3025230f6035b7b8c000e8cca6ca3992bedaa05f7b165e7c3a5f1ae8ec8a`。 |
| 交互式 PTY | Bash 的标准输入和输出均通过 `test -t`。`stty size` 显示窗口从 27 行 82 列变为 37 行 103 列。Bash 读回了 Node.js 写入的文本，返回 `pty-ok`，以状态码 0 退出。 |
| 非交互问答 | 使用只监听本机回环地址的 OpenAI 兼容模拟服务和测试密钥。四次请求后，`-p` 输出 `OK`。Air 写入一个新会话，旧版测试配置未改变。 |
| Shell 与搜索工具 | 模拟服务在后续请求中收到了 Shell 输出 `TestShellPass` 和退出码 0。在 `PATH` 中找不到 `git`、`rg` 和 `grep` 时，搜索工具仍返回了 `sample.txt` 中的预设匹配文本。 |
| 手动导入 | `--termux-import` 复制了 66 个测试会话和一份设置文件。逐一比对后，67 个文件的内容均与原件相同，修改时间最大偏差小于 1 毫秒。 |

### 旧会话恢复 · 早期 `.1` 构建

恢复测试使用了同版本号的另一个归档，SHA-256 为 `424ae3077bfa43e4c8d60d8df92acfb9916a7b21c3c910fbeee1959ff288784e`。上表所列的后续构建增加了导入时保留修改时间的处理，并重新核对了文件内容和时间。

1. 用原版 `@mmmbuto/qwen-code-termux@0.22.2-termux` 和本地模拟服务录制一个测试会话，再复制 65 份并替换会话 ID。当前项目共 60 个会话，另一个项目 6 个。
2. 导入全部 66 个会话后，当前项目列出了预期的 60 个会话。
3. 恢复原始测试会话后，模拟服务收到的请求包含此前的用户消息和助手回复。新消息只追加到 Air 副本，旧版测试会话和设置保持不变。

非交互问答与恢复测试沿用[端到端测试用例](../tests/e2e/smoke.mjs)，保留网络连接限制，并将启动方式改为 QEMU 和 Termux Node.js。旧版启动器会重启 Node.js，因此仅在旧版测试进程中将 `process.execPath` 指向 QEMU 启动脚本。
