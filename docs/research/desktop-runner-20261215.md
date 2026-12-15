# PI Coffee Desktop Runner 选型与验证方案

> **后续设计已调整传输方案。** [Desktop Runner 设计提案](../spec/desktop-runner.md)采用服务器单端口、设备主动连接和目标机批次执行。下文的 SSH 短命令方案保留作对照，非当前推荐的桌面通道。

2026-12-15 · 调研及选型建议，非上线记录。Server 以 [GitHub 与 Gitea 一致的主线 a9b18d9](https://github.com/awangs1986/pi-coffee-server/tree/a9b18d931a7c715fc8ffdf532203ec5e967741fb) 为准；`pi-computer-use` 引用的是内网 Gitea 上的固定提交。未连接用户设备、安装软件或执行桌面操作。下文的验收项均待实测。

## 决策

**保留 Linux Host 上的原生 Codex CLI 和 SSH 工作流。自写桌面桥接程序，Windows 优先封装已有的 [pi-computer-use v4](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/README.md)，Mac 先验证 [Peekaboo GUI Bridge](https://github.com/openclaw/Peekaboo/blob/80110f0e0a1fadba580446983150d4e49a93e17f/docs/permissions.md#bridge-and-subprocess-runners)。** 先让模型可靠看见指定窗口，再开放受控动作。暂不分叉 Codex，不重写整套截图、辅助功能和键鼠驱动。

**先做一个 Windows 验证版本。** 保留原有编译和文件传输路径，模型只在调试需要时向桌面助手请求窗口信息。对一次游戏故障排查，首个有用的交付物是同一时刻的目标窗口截图、构建号和客户端日志。对 Cubase，首个可验证的动作是在工程副本上启动和停止播放，并读回播放位置。两个场景都不需要先重建模型循环或语音界面。

首版不承诺实时语音、持续视频、后台玩游戏或 Skydive 的响应速度。以“从请求到拿到可核对结果”为计时单位，分开记录首次启动、后续操作、截图传输和模型耗时。只有在同任务复测表明 SSH 建连占主要时延时，才增加持久双向通道；不为未经测量的瓶颈改动所有 SSH 操作。

## OpenAI 公开了哪些接口

| 路线 | 公开证据与判断 |
| --- | --- |
| Skydive | [12 月 14 日公告](https://openai.com/index/meet-skydive/)和[使用说明](https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac)描述了 macOS 版 ChatGPT 桌面应用的语音、文字和屏幕标注体验，公告将 Windows 列为后续计划。可借鉴随时停止和可见反馈。 |
| Computer Use 与远程连接 | [产品说明](https://learn.chatgpt.com/docs/computer-use)给出了桌面端 Any App 或插件入口。Windows 使用已解锁的前台桌面，Mac 需录屏和辅助功能权限。[官方远程连接](https://learn.chatgpt.com/docs/remote-connections)能使用已配对电脑的 Computer Use。该文另述的 SSH 项目连接由桌面应用经 SSH 启动远端 Codex app server，执行项目文件和 shell 操作。两条路径都没有给出从现有 Linux CLI 取得任意远端桌面控制句柄的接口。 |
| 开源 Codex | 核对 [rust-v0.177.4 发布物](https://github.com/openai/codex/releases/tag/rust-v0.177.4)、[源码树](https://github.com/openai/codex/tree/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs)、[CLI 命令分派](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/cli/src/main.rs#L168-L182)和[应用访问配置](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/config/src/computer_use.rs#L9-L35)。可复用 [Apache-2.0](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/LICENSE) 范围内的 CLI、MCP 和策略结构。[exec-server](https://github.com/openai/codex/blob/50c90d2e9294930c2a5ee77eb106498f1e2a096e/codex-rs/exec-server/README.md)负责进程、文件与传输；应用清单和桌面应用启动命令本身不执行截图或输入。 |
| Responses API | [Computer use](https://developers.openai.com/api/docs/guides/tools-computer-use) 支持把模型和开发者管理的桌面连接起来。OpenAI 确有可改写的 [MIT 示例](https://github.com/openai/openai-cua-sample-app/blob/6dd34b40acc1d002696ccd41aaf0a1f2f2be290c/LICENSE)，其中 [Python worker](https://github.com/openai/openai-cua-sample-app/blob/6dd34b40acc1d002696ccd41aaf0a1f2f2be290c/python-app/app/desktop/worker.py#L151-L169) 使用 PyAutoGUI。[README](https://github.com/openai/openai-cua-sample-app/blob/6dd34b40acc1d002696ccd41aaf0a1f2f2be290c/README.md#L5-L11)明确区分示例与产品内部实现。整套接入要增加 API 调用和另一套执行循环，当前优先保留原生 CLI。 |

**本次能确认的 CLI 扩展点是自有 MCP。** [Codex MCP 文档](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)说明 stdio 与 Streamable HTTP，[配置表](https://learn.chatgpt.com/docs/config-file/config-reference)列出工具筛选项。[插件文档](https://learn.chatgpt.com/docs/plugins)区分通用插件和桌面专用插件。再核对 OpenAI 的[公开插件示例范围](https://github.com/openai/plugins/blob/b81fd9eb0c96f5cfa06cab4479560bdec4c52592/README.md)、[默认目录](https://github.com/openai/plugins/blob/b81fd9eb0c96f5cfa06cab4479560bdec4c52592/.agents/plugins/marketplace.json)及 [API 登录目录](https://github.com/openai/plugins/blob/b81fd9eb0c96f5cfa06cab4479560bdec4c52592/.agents/plugins/api_marketplace.json)，未找到官方承诺可独立部署到目标机、由第三方 Linux CLI 通过 SSH 调用的 Skydive 或 Computer Use MCP。示例目录并非全量产品清单，结论仅限这些公开接口。将来若官方提供有版本、许可和远端会话约定的独立执行器，可按下文同一验收标准复评。

## 复用边界

### Windows 先用现有引擎

[pi-computer-use 的 6183e53 版本](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/package.json)已经把 Oh My Pi 19.4.3 包成 stdio MCP，运行依赖为 Bun 1.4.4 及以上，使用固定的上游 npm 发行包，本地附有[源码来源说明](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/vendor/oh-my-pi/UPSTREAM.md)和 [MIT 许可](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/LICENSE)。[服务入口](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/server.ts#L79-L129)提供结构化 `computer` 和 Windows 专用的 `capture_window_wgc`。[Windows 辅助进程](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/windows.ts#L60-L72)按 HWND 请求图像或 OCR，指定 `bring_to_front: false`，并报告最小化、窗口消失或捕获不可用。这个组合值得先在被遮挡的窗口化游戏上验证。

- **只读权限要落实到每次调用。** [服务代码](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/server.ts#L62-L101)按调用链计算读写属性。[上游方法表](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/vendor/oh-my-pi/packages/coding-agent/src/tools/computer/call.ts#L15-L94)在同一工具里允许按键、打开应用和剪贴板访问。只筛选 MCP 工具名仍过宽。首版由桥接程序构造调用，限定目标、方法和参数，不接受任意链，关闭脚本、剪贴板和全屏抓取。
- **能截图不代表能点击。** [v4 使用约定](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/README.md#L26-L42)明确区分 WGC 图像坐标和原生输入坐标，也说明默认拒绝自动前台接管，独立服务没有交互审批。优先使用新鲜的辅助功能元素引用。需要物理输入时，先获授权并在同一桌面重取原生帧，校验目标、焦点、缩放和几何变化。需要接管却无法取得授权时退回观察。
- **桌面进程留在已登录用户的会话。** Microsoft 的[交互式服务说明](https://learn.microsoft.com/en-us/windows/win32/services/interactive-services)建议用用户会话中的进程和受控进程间通信。对 [SendInput](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput)，目标完整性级别不能高于调用者。SSH 认证成功后仍要检查桌面和目标可用性，锁屏、会话变化或权限不合时停止，不自动提权。

### Mac 先保留专用操作，通用桌面按需验证

Logic Pro 这类已有专用工作流的应用，优先用应用自身的工程、轨道和播放状态接口；只在缺少所需信号时补通用桌面观察。Mac 是第二阶段，不作为 Windows 试点的前置依赖。

v4 的[支持说明](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/README.md)列出 Windows 和 Linux。所附上游代码已有 [macOS AX 与输入模块](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/vendor/oh-my-pi/crates/natives/src/desktop/macos/mod.rs#L1-L18)、[ScreenCaptureKit](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/vendor/oh-my-pi/crates/natives/src/desktop/macos/capture/screen_capture_kit.rs#L1-L4)及[权限归属检查](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/vendor/oh-my-pi/crates/natives/src/desktop/macos/permission.rs#L1-L45)。这值得做同协议试验，尚不足以宣称整个 v4 包已在 Mac 上可用。

在 macOS 15+ 上，首选验证 [Peekaboo v4.9.12](https://github.com/openclaw/Peekaboo/releases/tag/v4.9.12)（[MIT](https://github.com/openclaw/Peekaboo/blob/80110f0e0a1fadba580446983150d4e49a93e17f/LICENSE)）。其[权限说明](https://github.com/openclaw/Peekaboo/blob/80110f0e0a1fadba580446983150d4e49a93e17f/docs/permissions.md#L21-L32)和 [SSH 专节](https://github.com/openclaw/Peekaboo/blob/80110f0e0a1fadba580446983150d4e49a93e17f/docs/permissions.md#L61-L77)指出，后台进程即使探测到权限，也可能只抓到壁纸。让同一用户按需运行的 CLI 显式选择已启动的 [GUI Bridge 本地套接字](https://github.com/openclaw/Peekaboo/blob/80110f0e0a1fadba580446983150d4e49a93e17f/docs/bridge-host.md#L9-L34)，沿用其[调用方校验](https://github.com/openclaw/Peekaboo/blob/80110f0e0a1fadba580446983150d4e49a93e17f/Core/PeekabooCore/Sources/PeekabooBridge/PeekabooBridgeHost+Clients.swift#L225-L266)。按 Apple 的[屏幕录制](https://support.apple.com/guide/mac-help/mchld6aa7d23/mac)和[辅助功能](https://support.apple.com/guide/mac-help/mh43185/mac)说明核对实际授权进程。以读取目标窗口中的已知文字或图案作为成功条件。

### 外部候选与切换条件

| 候选 | 适用场景与限制 |
| --- | --- |
| [CursorTouch Windows-MCP v0.9.1](https://github.com/CursorTouch/Windows-MCP/releases/tag/v0.9.1) · [MIT](https://github.com/CursorTouch/Windows-MCP/blob/56c1a83e436abb7dd5c017d8b013c20dc8a6f3d3/LICENSE.md) | 用于常规 Windows 应用的 UIA 和多屏截图对照。[登录任务实现](https://github.com/CursorTouch/Windows-MCP/blob/56c1a83e436abb7dd5c017d8b013c20dc8a6f3d3/src/windows_mcp/__main__.py#L1101-L1168)已有按用户登录触发的低权限计划任务，默认回环 Streamable HTTP，安装命令只传输协议、地址和端口。[截图参数](https://github.com/CursorTouch/Windows-MCP/blob/56c1a83e436abb7dd5c017d8b013c20dc8a6f3d3/src/windows_mcp/tools/snapshot.py#L43-L82)中的 `display` 和 `region` 选显示器和矩形，不能据此选择另一登录会话，也不保证取得被遮挡窗口的内容。[上游限制](https://github.com/CursorTouch/Windows-MCP/blob/56c1a83e436abb7dd5c017d8b013c20dc8a6f3d3/README.md#L1075-L1083)明确不支持玩电子游戏。 |
| [Microsoft winapp CLI v0.8.0](https://github.com/microsoft/winappCli/releases/tag/v0.8.0) · [MIT](https://github.com/microsoft/WinAppCli/blob/696222f72e80c669671845bd6c7b0286eefab987/LICENSE) | 若 v4 在标准控件上不稳定，先用 [`winapp ui`](https://learn.microsoft.com/en-us/windows/apps/dev-tools/winapp-cli/ui-automation) 对照检查、调用和回读。它也有 [WGC](https://github.com/microsoft/WinAppCli/blob/696222f72e80c669671845bd6c7b0286eefab987/src/winapp-CLI/WinApp.UIAutomation/Capture/WgcWindowCapture.cs)，但[截图命令](https://github.com/microsoft/WinAppCli/blob/696222f72e80c669671845bd6c7b0286eefab987/src/winapp-CLI/WinApp.Cli/Commands/UiScreenshotCommand.cs#L58-L76)可能还原窗口或切到前台，不宜默认用作无干扰采集。 |
| [Microsoft Research Hybrid Computer Use v1.0.1](https://github.com/microsoft/Hybrid-Computer-Use/releases/tag/v1.0.1) · [MIT](https://github.com/microsoft/Hybrid-Computer-Use/blob/00eaeebe8ac0d275e46f875bdb5347e5f326faa1/LICENSE) 与[第三方声明](https://github.com/microsoft/Hybrid-Computer-Use/blob/00eaeebe8ac0d275e46f875bdb5347e5f326faa1/THIRD_PARTY_NOTICES.md) | 若双端维护成本成为主要问题，再评估其 [AX、GUI 和每桌面守护进程](https://github.com/microsoft/Hybrid-Computer-Use/blob/00eaeebe8ac0d275e46f875bdb5347e5f326faa1/docs/CODE.md#L106-L137)。该版本仅发布 Linux amd64 制品，Windows 和 Mac 需[自行构建](https://github.com/microsoft/Hybrid-Computer-Use/blob/00eaeebe8ac0d275e46f875bdb5347e5f326faa1/docs/PLATFORMS.md#L58-L127)，Mac 部分操作用私有 SkyLight 接口，Windows [抓取屏幕像素](https://github.com/microsoft/Hybrid-Computer-Use/blob/00eaeebe8ac0d275e46f875bdb5347e5f326faa1/computer-use/native/windows/ComputerUse.Windows.Runtime/NativeDesktop.Capture.cs#L21-L45)。[`mcp --attach`](https://github.com/microsoft/Hybrid-Computer-Use/blob/00eaeebe8ac0d275e46f875bdb5347e5f326faa1/computer-use/internal/transport/mcp_attach.go#L12-L28)使用固定的 `mcp` 会话且[连接失败会尝试启动进程](https://github.com/microsoft/Hybrid-Computer-Use/blob/00eaeebe8ac0d275e46f875bdb5347e5f326faa1/computer-use/internal/transport/daemon_client.go#L36-L49)，跨 SSH 接入仍需确认进程所在桌面和任务隔离。 |

Windows-MCP 对照试验应由受控启动器给 `serve` 传 [`--tools` 或 `WINDOWS_MCP_TOOLS`](https://github.com/CursorTouch/Windows-MCP/blob/56c1a83e436abb7dd5c017d8b013c20dc8a6f3d3/src/windows_mcp/__main__.py#L682-L696)。例如只选 `DisplayInventory,Screenshot,Snapshot`，[源码仍保留 `ControlStatus`](https://github.com/CursorTouch/Windows-MCP/blob/56c1a83e436abb7dd5c017d8b013c20dc8a6f3d3/src/windows_mcp/__main__.py#L539-L555)。禁止调用方提供 [`save_path`](https://github.com/CursorTouch/Windows-MCP/blob/56c1a83e436abb7dd5c017d8b013c20dc8a6f3d3/src/windows_mcp/tools/snapshot.py#L107-L136) 或任意采集范围。其[控制倒计时](https://github.com/CursorTouch/Windows-MCP/blob/56c1a83e436abb7dd5c017d8b013c20dc8a6f3d3/README.md#L713-L724)在无人应答时会取得控制权，不能替代用户的明确授权。

## 接入与验收

沿用[当前 Host 分工](../architecture/topology.md)、[用户明确触发 SSHME 的约定](https://github.com/awangs1986/pi-coffee-server/issues/42)和[凭据隔离要求](https://github.com/awangs1986/pi-coffee-server/issues/17)。第一版建议按以下路径工作。

```text
原生 Codex CLI → Linux 侧按任务授权的桌面 CLI → 已授权 SSH 短命令
  → 目标机同用户本地 IPC → 已登录桌面的助手 → v4 子进程或 Peekaboo GUI Bridge
  ← 小型结构化结果和图像引用，按需取回目标窗口图像
```

由用户在目标桌面按需启动助手。让助手维持本机引擎状态，SSH 每次只发送一个请求并取回结果。关闭助手即可停止新调用，默认不新增网络监听、登录任务或全局 MCP。目标机内部可直接使用 v4 的 MCP；Linux 上是否给 Codex 增加专用 MCP 工具，是独立的第二步。

### PI Coffee 侧：把「连接成功」拆成三件事

| 判据 | 现有证据与缺口 | 推荐接法（尚未实现） |
| --- | --- | --- |
| 选对电脑 | [Host 按账号选管理器，再按对话定位 SSHME](../../src/host/server.ts#L693)；[Web 命令](../../public/sshme.js#L1)和[现行约定](../spec/sshme.md#dispatch-and-agent-guidance)要求显式请求。[配置测试服务器](../spec/test-runners.md)是另一套记录。 | 先在现有 `/sshme` 确认页明确选「仅命令 / 查看窗口 / 允许操作」。Host 固定本次账号、任务、目标及权限；保存过连接不等于长期允许桌面控制。普通 Chat、Fork 准备、其他对话一律不自动挂载。 |
| 连到正确桌面 | [Runner CLI](../../src/host/runner-cli.ts#L5)只有 list、exec、upload、download。[SSH 实现](../../src/host/runner-ssh.ts#L10)清除端口转发，且[执行器](../../src/host/runner-ssh.ts#L34)忽略 stdin、进程结束才返回、stdout + stderr 合计限 1 MiB；[MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports#stdio)则要求双向收发。 | 先用短命令取状态和小回执。登录桌面中的助手持有 v4 子进程和引用，SSH 端仅请求它做一次有界操作；不得每次点按都重启 v4。图用现有文件通道按需取回。**不**放宽全局上限，不需要开放新的入站端口。 |
| 模型能用，操作可核实 | [原生 Codex 适配器](../../src/host/codex-adapter.ts#L191)启动时会注册本地 MCP，[准备阶段](../../src/host/codex-adapter.ts#L349)另行禁用工具。可参考 [peer-tool](../../src/host/peer-tool.ts#L28) 的接法；它是另一项功能，不共享授权。 | 第一阶段由明确请求携带桌面 CLI 使用说明，模型通过现有命令工具操作，先不要求原生会话热加载。第二阶段如有必要，才把相同能力包装成 Codex 可用的本地 stdio MCP，并验证已启动对话如何在安全边界生效和撤销。无需 fork Codex，也不更换模型登录方式。 |

**截图预算也是成功条件。** [Codex 转换器](../../src/host/codex/translate.ts#L87)会把 MCP 结果序列化成文本；[精简模式](../spec/conversation-delivery.md)只影响显示，不能保证原生记录变小。[主线 Fork](../spec/task-preparation.md#large-fork-evidence-100)还有单页 32 MiB、累计 256 MiB 的证据预算。首版建议优先返回窗口与控件摘要，仅在视觉判断需要时把限尺寸的目标窗口图交给模型；原图和连续帧不内嵌到命令回显。最终证据经[任务文件通道](../spec/task-storage.md#ownership-and-layout)交付；临时图按总字节、数量和到期时间清理。验收时同时量原生历史增量与两端磁盘增量，不能只看 Web 流量。

[Codex App Server 官方协议](https://learn.chatgpt.com/docs/app-server)支持 `config/mcpServer/reload`（从磁盘重载并为已加载会话排队刷新）和带 `threadId` 的 `mcpServerStatus/list`。前者不是“只给这一个对话授权”，后者才可用于核对工具是否对具体对话可见。实验性 `dynamicTools` 还可能随线程元数据恢复。建议不要通过改所有用户共用的配置来切换桌面能力；**工具可见性与执行授权分开检查**。

### 如何拆分实现

- **目标机：** 在 `pi-computer-use` 旁增加独立启动器，持有一个桌面任务的 v4 stdio 会话。Windows 先由用户在正常桌面启动，通过本机 IPC 接收请求；如需免手动启动，再评估[只在用户已登录时运行](https://learn.microsoft.com/en-us/windows/win32/taskschd/principal-logontype)的交互任务。不能假定 SSH 进程与桌面进程处于同一登录会话；[命名管道权限](https://learn.microsoft.com/en-us/windows/win32/ipc/named-pipe-security-and-access-rights)与任务配对都需验证。若无法把请求绑定到已确认的桌面就停止，不能猜当前活动用户。
- **Linux 端：** 在 Server 侧做独立桌面适配模块，复用 SSHME 连接选择。首版只给出 `status → inspect → capture → release`，验证只读后才增加 `act → inspect`。能力按登录会话和目标窗口授权，窗口重建后旧引用失效；停止、断开和超时撤销桌面输入权，不终止普通 Agent 任务。建议与[独立插件先例](../adr/0025-independent-completion-speech.md)一致：Host 管路由和授权，引擎版本由桌面项目独立维护，Web 不代理持续视频。关闭插件后原有 SSH 命令仍可用。
- **别重复引入 Windows-MCP。** v4 的 [WGC/OCR 支持](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/windows.ts#L19-L28)已经调用现有 Python 服务，后者[固定使用 Windows-MCP 0.9.0](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/server/requirements.txt)。对照试验的上游 0.9.1 不是当前依赖，不原地覆盖。[历史 v3.2 验证记录](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/handoff.md#L24-L38)包含遮挡抓帧与最小化结果，不能当作 v4 经 SSH 接入 PI Coffee 的验收证据。

### 真机验收顺序

| 阶段 | 进入下一阶段前必须拿到的证据 |
| --- | --- |
| 1. 只读观察 | 对照同一目标的正常、被遮挡、最小化、双屏不同缩放及窗口重建状态。在用户授权的测试窗口显示变化标记，证明截图来自该窗口及当前时刻。遮挡时不得返回遮挡者，无法验证时明确报不可用。记录耗时、图片大小及模型实际读到的标记。 |
| 2. 单步操作 | 将短时控制权绑定到用户、任务、设备、桌面会话和目标进程及窗口。同一桌面只许一个任务输入。窗口或焦点变化、锁屏、手动停止和授权到期后拒绝新动作。记录操作编号，模拟回包丢失和重连，结果未知时先重读状态，禁止自动重放动作。 |
| 3. 场景闭环 | 在窗口化游戏的测试构建复现一个菜单或画面故障，截图和日志能定位同一事件。连续时序操作交给引擎测试接口。Cubase 使用工程副本，核实实际版本和键位，优先用已配置的 [MIDI Remote](https://www.steinberg.help/r/cubase-pro/15.0/en/cubase_nuendo/topics/remote_control/remote_controlling_c.html) 或[走带快捷键](https://www.steinberg.help/r/cubase-pro/15.0/en/cubase_nuendo/topics/key_commands/key_commands_transport_category_c.html)，验证播放位置先推进再停止。截图不能验证声音，涉及混音时另验[导出音频](https://www.steinberg.help/r/cubase-pro/16.0/en/cubase_nuendo/topics/export_audio_mixdown/export_audio_mixdown_r.html)。 |
| 4. 接入原生工具 | 用两个用户和两个任务交叉验证权限、图像归属、断线恢复和撤销。核实工具输出、截图预览和用户停止均生效。任何越界取图、误操作、重复输入或不可停止都阻止开放控制，保留已验证的只读路径。 |

若只有某个应用缺少可读控件，先补该应用的专用接口。只有目标捕获、权限判断或输入可靠性在同一用例上持续失败，且现有替代项也不达标，才单独重写对应的系统适配模块。
