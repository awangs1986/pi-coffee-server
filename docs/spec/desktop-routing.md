# Desktop Runner 统一桌面操作

**1.36 更新**　[内置 Computer Use](computer-use-core.md) 统一 Codex 与 Pi 的按需发现、SSHME 和测试机接入、授权及停止。下文中需手动开启桌面模式的旧流程仅供历史对照。

Server 1.35 / Windows 助手 0.2.1 候选 · [设备合同](desktop-runner.md) · [实时操作](desktop-realtime.md) · [SSHME](sshme.md) · [测试机](test-runners.md) · [路线 #182](https://github.com/awangs1986/pi-coffee-server/issues/182)

PI Coffee 管理的桌面观察、截图、点击和操作统一交给 Desktop Runner。Host 选择授权，设备助手在用户分享的窗口内执行。SSH 保留命令、构建、测试和传输。没有额外推理服务，未增加 Windows 入站监听。Host 内网监听默认关闭。

## 三个入口

| 入口 | 目标 | 发送行为 |
| --- | --- | --- |
| 空闲对话输入 /desktop | 独立共享的 Windows 窗口，未核验 SSH 同机 | 连接本身不发送任务 |
| /sshme 加请求，勾选「同时共享窗口」 | 本人、本对话确认的 Windows SSH 连接 | 保存并验证 SSH，必要时先建空对话。再选窗口和权限，原生工具就绪后按原请求编号提交一次 |
| Work → 配置测试服务器 → 关联桌面 | 当前账号已保存的 Windows 测试机，WSL 和 Windows 共用该 SSH 入口 | 关联不发任务，随后由用户发出目标 |

命令协助仍支持 Linux、macOS 和 Windows。测试机配置不会授予桌面权限。普通 Chat 无测试机指引、无自动桌面权限。明确分享后才有桌面工具。连接或停止无需重启整个 Host，连接时只重建当前空闲对话的原生运行时，ACP 通过原进程重载同一会话。执行中需要 GUI 时报告还缺哪项授权，等用户连接后再继续，禁止自行重跑。

## 关联和撤权

- 每次共享连接，助手在当前 Windows 用户的 LOCALAPPDATA/.coffee-desktop 下创建一个随机 UUID 命名的空文件。经已认证设备连接报告名称，断开时只清理自己的标记。进程异常退出可能遗留无效空文件，下次不复用。旧设备仍可独立分享。
- Host 根据当前账号、用途、对话和保存的 runner ID 选择 SSH 连接。仅对合法随机名使用固定的 Windows Test-Path，核对同一用户配置目录内的文件存在，检查最长 20 秒。没有读取文件内容。标记用于防止误连，无法证明不受信任机器的物理身份。
- 同机核验在授权之前进行一次。确认后、每次续期和每次调用复核保存记录、编辑代次、任务生命周期和设备连接。更新配置、换用户、重连或换窗均需重新关联。只读不公布 run。关闭、隐藏、切换对话、过期或不确定结果不重放。保留原有停止回执、15 秒租期和 30 秒准备期限。
- Host 为已验证的 SSHME 请求生成一次性请求编号，按账号与对话短期保存原文摘要和连接版本，最长 10 分钟。仅允许追加上传清单。命令专用请求与现有桌面冲突时拒绝投递。过期、重启后丢失或目标改变的带编号请求需重新确认。旧 Web 的完整原文摘要仅用于识别提示来源，不产生授权。
- Work 的常规引导按配置、用途和状态改变更新，SSHME 请求不混入默认测试目标。授权与工具清单独立校验，任何提示文本都不能创建租约。原生会话和模型可能看到共享内容，应选择可分享的测试窗口。

## 原生接入边界

- Codex 的 Coffee 交互进程通过启动配置关闭内建 computer_use。新 Work 线程用 [App Server 动态工具](https://developers.openai.com/codex/app-server/) 注册 coffee_remote_status，通过 item/tool/call 向 Host 查询。该入口不接收目标参数，不发出操作。动态声明随原生线程保存，旧线程不能依赖恢复时补注册。已授权新旧线程都通过 coffee_desktop MCP 执行，Host 校验当前线程的 inspect 或 inspect、run 精确清单。原生摘要、Fork 准备和目录发现不接收授权。
- Pi 用原生扩展注册 coffee_desktop_inspect 和可选的 coffee_desktop_run，复用相同参数和 Host 接口。已授权的 Chat 仍保留零系统提示。Work 或已连接的 Pi 在 tool_call 阶段拒绝另一个已知 computer、computer_use 或 computer_use_preview 请求并给出入口。
- Claude 和 ACP 适配器在交互启动或恢复时提供相同 stdio MCP。Claude 继承本地环境。ACP 在本机 stdio 的会话配置里指定 MCP 子进程环境，不把授权写进命令行和消息。ACP 无法证明后台写入已停止，连接时保留进程，重载原会话并忽略重复的历史投影。客户端必须能继承环境并请求工具清单，未取得清单时不自动投递。此回执只证明服务端已响应清单请求，弱于 Codex 的原生线程核验。第三方 CLI 的其他内置工具、用户脚本及任意 shell 不受统一拦截。不检查 shell 关键词。
- 设备未配对、离线、未连接、准备中、仅查看、允许操作、过期分别处理。发现接口只给状态、用途和下一步，返回内容不含设备清单、窗口正文和凭据。窗口内容为数据。只有控件检查或应用状态回读能确认结果，单纯送达不能当作成功。

## 验收

远程执行 Server 检查，另运行 scripts/probe-desktop-discovery.mjs 并传入真实 Codex 可执行路径。该脚本使用回环模拟提供方，验证原生声明、回调和下一次推理的结果。scripts/probe-desktop-runner.mjs 和 scripts/probe-desktop-web.mjs 使用同版本助手，分别核对工具执行与浏览器连接。SSHME 浏览器夹具使用合成 SSH 通道，另在 Windows 核对标记的创建、可见性和清除。正式启用前仍应分别验证现场双机误选、完整 SSH 到真实窗口、其他 CLI 版本的清单继承，以及无工具名提示时模型自主选择。生产启用独立记录。
