# Desktop Runner：远程连接，目标机批量执行

**1.36 更新**　[内置 Computer Use](computer-use-core.md) 统一 Codex 与 Pi 的按需发现、SSHME 和测试机接入、授权及停止。下文中需手动开启桌面模式的旧流程仅供历史对照。

2026-12-16 · Server 1.35 / 设备助手 0.2.1 源码候选。**内置但默认不监听，启用和部署是独立操作。** [安装、指纹核对和停止](../../packages/desktop-runner/README.md) · [设备包](https://github.com/awangs1986/pi-coffee/tree/codex/desktop-router/packages/desktop-runner) · [调研](../research/desktop-runner-20261215.md)。

## 0. 1.35 历史基线

浏览器 1.34 与旧 Host 共存时，只有当前账号的版本接口确认桌面插件已选用，才展示旧版桌面连接命令。缺失或停用时保留输入草稿，不发送给模型。此项不启用设备监听。

[统一桌面操作](desktop-routing.md) 定义 1.35 的 SSHME、测试机和各引擎接入，优先于下列 1.34 基线与历史路线。

[实时感知增量合同](desktop-realtime.md) 与本节共同定义 0.2.0。新版本扩展原有工具，新增源图变化区域、客户区局部复核、窗口 WGC、单独授权的 DXGI、限时测试接口、语义模板、计时及连续观察。只在同范围可比较时返回差异。未启用小模型。

- Codex 优先。现有 Web 登录 → 用户选择设备与对话 → 独立 Host 插件 → 一条设备主动建立的 WSS 连接。设备端是 Windows 交互助手。未提供任意脚本、Mac 客户端、通用 SSH 降级或跨账号设备共享。普通聊天不注入桌面提示词，配对、打开窗口、停止不向模型发送新任务。
- 启用后，Web 左上角「桌面设备」和 `/desktop` 单独管理设备；独立连接不读取 SSH 配置，关联时由 Host 核对 SSH 目标。临时配对码单次使用，5 分钟有效，首次核对服务器证书指纹；随后凭每设备证书接入。每次只同步本机主动分享的一个窗口。进入其他对话、隐藏页面、断开或失联会停止或超时撤权，不恢复控制或重放。操作用户与本机用户均可停止。此功能沿用同主机软隔离假设，不对恶意的同 UID 系统进程提供隔离保证。
- [Host](../../src/host/server.ts) 对用户、任务生命周期和设备窗口代次复核，拒绝繁忙与排队中的对话。在已确认授权的空闲对话上重建原生进程；[Codex 适配器](../../src/host/codex-adapter.ts) 只为此任务挂载 `coffee_desktop`。停止立即失去操作权限；已经启动的 Codex 可能仍列出失效的工具，直到重开。
- Web 在设备确认后显示「正在准备桌面」。[原生适配器](../../src/host/codex/desktop.ts) 再向该线程查询工具列表，最长等待 5 秒，只重试元数据读取。权限与实际工具完全一致才允许调用。若原生线程一直没有启动，准备授权最迟 30 秒失效。就绪后每 5 秒续期，失联 15 秒超时。左上角的 Host 插件列表区分内置版本和实际监听状态。
- [MCP 接口](../../packages/desktop-runner/mcp.ts) 的查看模式提供 `inspect({query?,offset?,image?,ocr?,since?})`。每页最多 60 个控件，超出传输预算时通过 `nextOffset` 续读。原生 UIA 用于标准控件，PrintWindow 只采选定窗口。可选 v4 WGC 支持按需读取单窗口截图或文字，OCR 文本上限 3 KiB，不能用于生成点击坐标。控件可用时优先用控件，截图和 OCR 互斥。截图最大 256 KiB，走同端口单独的 HTTPS 请求。模型和原生历史可能包含屏幕内容，Coffee 的实时工具流和重载历史只投影操作类型、状态与计数。
- 操作模式另有 `run({base,steps?,routine?,remember?,deadlineMs?,evidence?})`。首次调用先 inspect，之后可沿用返回的 `nextView`。每批至多 12 步，默认 8 秒，最长 15 秒。控件用 `ref` 或唯一的 `find:{role,name}` 指定。set、select、expand、scroll 均检查原控件上的实际变化。invoke 和基于新鲜帧的首步 click 后，继续输入前必须 wait 或 check 一个之前不成立的条件。单纯送达标记为 delivered，效果不确定时停止并要求重读。回执仅保存摘要与进度，24 小时后在下一轮清理时回收，最多 4096 项。断开或丢回包不重试输入。
- Web 停止时 Host 先撤权，等待设备确认，2 秒未确认即断开该设备连接。已送达应用的动作无法撤回。设备上的 Ctrl+Alt+F9 或关闭选择器可直接停止共享。
- Windows 助手优先用 UI Automation。对于只报告为 Pane 的旧 WinForms 子控件，助手会复核所属窗口与进程，再用 [Microsoft Active Accessibility](https://learn.microsoft.com/en-us/windows/win32/winauto/edit-control) 读取角色和状态。原生编辑框需要同时通过样式与受保护状态检查。仍然只应分享允许交给模型查看的窗口，图片、OCR 和应用自绘区域无法保证自动遮盖敏感内容。
- 旧版 Host 未提供任何插件目录且未配置桌面功能时，沿用原有的版本接口字段。标准 Server 会返回内置插件版本和监听状态。
- 单窗口示例 `{"base":"<view>","steps":[{"op":"set","ref":"<checkbox>","value":true},{"op":"invoke","ref":"<button>"},{"op":"wait","find":{"role":"text","name":"Applied"},"timeoutMs":2000}]}`。音频验收、实际游戏接入和跨窗口自动续跑仍待验证。受控测试窗口的移动证据不等于真实游戏兼容。

**下文为原始设计与演进目标，不是已交付能力或实测结果。** 例如更长批次、自动 OCR 降级、持久状态查询、macOS 和性能门槛仍需分别验证。

**决定：模型负责判断，目标机负责操作和验证。** 鼠标单击不是网络请求的基本单位。一次请求可以是一段“打开设置 → 等待对话框 → 设值 → 应用 → 核对”的操作。中途有意外才提前交还模型。目标是同一脚本在本机和远程需要相同的模型决策次数，远程只多一次批次传输。

## 1. 到底开哪个端口

~~~text
浏览器 ──现有 Web── Host（用户、对话、设备授权与停止）
                     │  本机 IPC
原生 Codex ─stdio MCP─┤
其他引擎 ─本地 CLI────┴─ Desktop Bridge（Linux，独立可选模块）
                                  ▲
               一个内网 TLS 端口，示例 7443，设备主动建立双向 WSS
                    ┌─────────────┴─────────────┐
             Windows 登录桌面助手             Mac 登录桌面助手（后续）
               ├ 服务于本机的批次执行器       ├ 应用专用接口
               ├ 控件 / 本地 stdio v4        └ AX / GUI Bridge
               └ WGC / OCR / 应用测试接口
~~~

- **模型侧用标准 MCP。** 由当前任务的适配器启动一个本地 stdio 工具，转入同一个 Bridge。无对应 MCP 接入的引擎先用本机 CLI，参数、回执与验收标准相同。模型不能指定网络地址、其他用户或其他设备。
- **设备侧用应用自己的 WSS 连接**，由目标机在登录桌面发起，服务器回送指令；不把 WSS 说成标准 MCP 传输。[MCP 传输规范](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)列出 stdio 与 Streamable HTTP，允许定制传输。这里的 WSS 只承载限定的桌面批次、停止、回执和证据，不是通用隧道。设备上不用额外开放入站端口，也不依赖 SSH 登录、桌面版 Codex 或公网中继。
- **一台 VM、一个可配置监听端口。** 仅绑定指定内网接口，独立于 Web 和 Host 的现有地址；不沿用公网转发。控制流与按需图像下载分开，后者用同一端口的 HTTPS 短时授权请求，不把大图排在停止指令前面。用户界面沿用 Web 已有通道。目标机不连 Web 登录页，不持有模型账号。
- **备选对比。** 固定一台工作站可直接在该机提供标准 Streamable HTTP MCP，由 Host 连接；若 IP 变化、多个用户共用机器或需要多台设备，需逐台管理入站访问和授权。只用 SSH 也可持久复用，但[当前实现](../../src/host/runner-ssh.ts#L34)是一次命令、忽略 stdin、结束才回包、输出上限 1 MiB，[现有参数](../../src/host/runner-ssh.ts#L11)还清除端口转发。首版只实现反向连接，不维护三套桌面传输；保留 SSH 做原有命令和文件传输，桌面掉线不自动改走 SSH 重放。WSS 不保证比持久 SSH 快，主要收益来自本地执行。
- **实现归属。** Server 维护 Web 选机、Host 授权、Bridge 与薄适配器；设备助手和桌面能力留在 [pi-computer-use](http://gitea:3000/awangs/pi-computer-use)，按能力与协议版本握手。沿用[单机拓扑](../architecture/topology.md)和[仓库分工](../adr/0021-pi-only-source-authority.md)，不增加数据库、全局 Codex 配置或第二套模型循环。停用插件不影响原生任务。

## 2. 两个人如何使用

1. 用户在左上角「桌面设备」生成一次性配对码（建议 5 分钟有效），在已登录的电脑上打开助手，核对服务地址与证书指纹，双方确认设备名。首次配对换取可撤销的设备身份，后续走双向 TLS。配对码、密钥和下载凭据不进入提示词或聊天记录。改 IP 可重连，重装或换密钥需重新配对。
2. 在空闲对话中点「连接桌面」或使用建议新增的 `/desktop`，选设备、应用窗口和「仅查看 / 允许操作」。默认仅查看。设备端提供可共享的应用/窗口清单，先授权再取内容。普通 Chat 不注入设备信息。一个用户看不到另一个用户的设备，明确分享同一设备也不转移对话权限。SSHME 连接和测试机记录均不能自动授予桌面权。
3. Host 签发短期使用权，绑定账号、对话、设备、登录会话、进程启动标识、窗口代次及有效权限；只给该对话暴露工具。设备助手复核绑定，排除窗口句柄复用。一个物理桌面同一时间只有一个输入方；第二个请求返回忙碌，不排队等人离开后突然操作。多窗口只允许选定窗口及预先声明、核实归属的子对话框。
4. 助手显示控制方、目标窗口、停止按钮和本地急停键。默认拒绝抢占前台；需要物理输入时要有明确授权。切换登录用户、锁屏、目标被替换、用户接管或撤销立即停输入。设备授权不是可以无限重复的动作授权；覆盖文件、对外发送等额外后果必须在动作前停下，另行确认。
5. 关闭网页不终止服务器上的普通 Agent。交互控制需单独续期，首版建议前台控制有效期 15 秒、每 5 秒续期，浏览器断开/隐藏后不再续期；设备本地计时到期即停止。网页重新可见只查状态，不补发输入。**停止桌面**和**停止整个任务**是两个操作，后者也撤销前者。

[当前 Codex 适配器](../../src/host/codex-adapter.ts#L191)已有任务工具接入先例，[准备会话](../../src/host/codex-adapter.ts#L349)禁用 MCP；[Grok 等 ACP 接入](../../src/host/native/acp.ts#L74)目前传空的 MCP 列表。先支持显式授权的 Codex 工作流；已启动线程若无法按任务启用工具，就在本轮使用相同的 CLI 接口，绝不为此重启 Host 或把能力写进共享配置。Fork、handoff、后台摘要和跨对话转达不继承授权。

## 3. 两个模型工具，一个本地循环

| 工具 | 输入 | 结果 |
| --- | --- | --- |
| `desktop.inspect` | 可选的控件查询、变化基线、目标区域、证据偏好 | 已授权窗口的简短状态、可用动作、短引用、观察版本；默认没有图片 |
| `desktop.run` | 有效观察版本或已审定的目标绑定、按序的有限步骤、完成条件、时间与证据预算 | 完成到哪一步、结果是否证实、关键变化、耗时、需要判断时的局部图 |

初次面对未知窗口先 inspect。已绑定且目标可唯一确认时允许一次 run 在本地补齐观察。查询、停止、撤销与按需取图属于控制通道，不要求模型不断轮询。使用工具时以版本协商的能力表为准；不支持的动作在首次输入前拒绝。

**批次执行规则：**

1. **整批预检。** 首版默认最多 12 步、8 秒，硬上限 24 步、15 秒，均不得超过剩余授权。允许 `find / invoke / select / set / wait / check / capture` 和预注册的专用动作；按键、拖动仅在目标与能力允许时启用。没有任意脚本、无限循环或模型构造的系统命令。长导出单独触发一次，凭操作标识观察完成事件，不能为了等待而持续持有输入权。
2. **本地选路。** 先选应用自身接口、游戏调试事件或浏览器 DOM；其次按需读 UIA/AX 控件；再用窗口局部 OCR 或视觉定位。需要判断遮挡、渲染或颜色时直接走图像，不强行遍历空树。一次操作已可能送达时，不允许换通道再点一遍。
3. **逐步验证。** 输入前重新校验窗口、焦点要求、控件角色、状态及引用代次。能读到目标值且已经满足时跳过写入。用语义定位器在当前窗口唯一命中才执行；旧引用失效、重名或出现非预期模态窗则停止。不能预先假设下一页控件已经存在。
4. **等待也在目标机。** 先订阅目标事件再执行动作，事件只触发回读；无事件支持时按 50 → 100 → 200 → 400 ms 有界退避，只查相关子树或图像区域。控件可操作、值已生效、日志出现或画面达到条件即可继续。无需每步固定睡眠或重新问模型。
5. **只在决策点返回。** 正常路径只返回一份差异。遇到未知对话框、不可验证的后果、目标漂移、预算用尽或必须靠人/模型判断图像时，在下一次输入前停止。明确列出已执行与未执行步骤。模型重规划时只执行余下工作。

### 例：一次工具调用设置并验证

下列字段为提案，不是可直接发送给现有 v4 的命令。Host 注入已绑定的目标与操作编号，模型只提交目标操作。示例中的控件名称和角色来自假定的验证程序。

~~~json
{
  "base": "view-31",
  "steps": [
    {"op":"invoke","ref":"settings"},
    {"op":"wait","ownedDialog":"图形设置","as":"panel","timeoutMs":1500},
    {"op":"set","in":"panel","find":{"role":"checkbox","name":"垂直同步"},"checked":true},
    {"op":"invoke","in":"panel","find":{"role":"button","name":"应用"}},
    {"op":"wait","in":"panel","text":"已应用","timeoutMs":2500},
    {"op":"check","in":"panel","find":{"role":"checkbox","name":"垂直同步"},"checked":true}
  ],
  "evidence":"on_exception",
  "deadlineMs":7000
}
~~~

~~~json
{"id":"op-74","status":"verified","verifiedThrough":6,"nextView":"view-32",
 "changes":["图形设置已打开","垂直同步：关→开","已应用"],"images":0}
~~~

这是对 **UI 状态** 的验证；如果用户要求确认渲染器真正启用垂直同步，还要读取引擎实际呈现模式或运行指标。控件不暴露时不得伪造 `ref`。若第 4 步后出现“需要重启”，返回 `needs_decision`、已发出的第 4 步及对话框内容，不重复“应用”或自动重启。

### 真正落到我们的 v4

[当前 v4](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/server.ts#L79-L129)的 `computer.chain` 最多两项，只是一个句柄再加一个方法，不能充当任意长度批次。助手在同一桌面会话内保留一个 v4 子进程，在本地逐次调用结构化方法，合并为一次跨机回执。默认关闭 `computer_run` 和自动前台接管。先测这条路径；只有本地进程间开销显著时才把热点循环下沉到 v4 进程内。

## 4. 哪些数据留在目标机

| 情况 | 目标机做什么 | 给模型什么 |
| --- | --- | --- |
| 标准控件 | 按窗口和角色批量读取必要属性；缓存短引用；监听变化后定点刷新 | 控件值、是否可用、变化的文本与对话框 |
| 自绘 UI | 本地 OCR、已知模板或局部帧比较；动作前重新定位 | 唯一命中则返回结果，歧义时返回标注小图 |
| 游戏动画、视觉回归 | 用引擎事件触发短时窗口采样；本地挑有差异的关键帧 | 构建号、时间戳、相关日志及一张按需拼图 |
| 界面变化不明 | 先回读；仍不明确才截取选定窗口 | 停止原因与必要图像，不回传整段视频 |

- 不默认调用 Oh My Pi 的 [win.observe](https://github.com/can1357/oh-my-pi/blob/d38b8d5e20f9ebeaf2892fef4054d8edc92c2576/docs/computer-use.md#L183)，它会同时采图和取树。无障碍动作优先用 ax/find。像素输入必须绑定新鲜的原生帧、窗口、缩放和几何版本；[WGC 抓图坐标](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/README.md#L26-L42)不直接用于点击。最小化、黑帧、停绘或无法验证来源时明确报不可用。
- 默认回执 ≤8 KiB，超出给出摘要与可分页引用，停止原因和动作状态不可截断。每次决策最多自动交付 1 张 ≤256 KiB 的局部图，保真原图仅显式取用。差分基线不一致时补目标子树，不能拼错版本。可复用工作流只缓存经过验证的语义步骤和应用版本，不缓存坐标或过期控件。
- 建议设备端每个活动桌面的临时帧池按实际分配计费，最多 64 MiB、8 帧、30 秒，任一先到即逐出，超限单帧缩放后再入池；总池 128 MiB。未使用的图像引用 60 秒内失效；断开、停止、换人立即作废。默认不落盘；显式交付的原图另走[任务产物](task-storage.md)并受任务配额约束。不要把 Base64 塞进工具文本或日志：[Codex 投影](../../src/host/codex/translate.ts#L87)会序列化工具结果，[精简显示](conversation-delivery.md)不等于原生历史压缩，[Fork 有读取预算](task-preparation.md#large-fork-evidence-100)。

## 5. 断线时先查结果，不再点击一次

1. 每批携带 `protocolVersion / deviceId / desktopEpoch / grantId / operationId / planHash / deadline`。Host 在首次发出前记录映射，同一工具调用重连沿用原编号。设备先按身份、期限、编号和计划摘要检查；同号同内容只返回进度或原回执，同号不同内容拒绝。旧连接上的延迟消息不在新一代连接执行。
2. 助手在首个副作用前持久登记，在动作发出前标记执行中，回读后记录结果。区分未发送、已发送未证实和已验证；有副作用的步骤遇超时或崩溃，无法证明未发出时返回 `effect_unknown`，冻结后续写入，必须先重新观察和核对。新编号也不得自动绕过核对。去重记录不含截图或输入正文，建议最多 24 小时、每设备 16 MiB；不淘汰有效期内仍在执行的编号，满额拒绝新写入。过期授权下的旧批次不再接受。
3. 控制消息优先、动作串行、等待可中断。每 5 秒探活，断线即撤权，静默失联最迟由 15 秒本地期限兜底。停止时清空未发步骤，释放助手持有的按键、鼠标及捕获资源。已进入应用的动作可能无法撤销；不能把“已请求停止”显示成“已停止”。
4. 新连接先协商版本、能力和新代次，允许原授权用户按编号只读查回执，不恢复输入权。不把重连等同于重新配对，不自动唤醒 Agent。断线前没有操作时无须重开对话。


## 6. 性能与推出门槛

下列为设计目标，不是测速成绩。对同一台目标机、同一构建、同一模型配置、同一初始界面做三组对照：A 本机运行同一个执行器；B 远程逐步截图和点按；C 本设计。先用固定计划隔离模型抖动，再用相同任务对比真实 Agent 全流程。使用授权测试电脑，串行执行，不批量创建 Agent 对话。分别记录首次连接、热连接、模型耗时、设备执行、传输、图像编码及工具回执耗时；从提交到验证结束测端到端时间，不能把应用本身等待算成网络成本。

| 验收场景 | 要求 |
| --- | --- |
| 已绑定、控件完整的六步设置流程 | 1 次 run、1 次命令往返、0 张图回模型；未知窗口允许先做 1 次 inspect。心跳不计，后台取图及所有网络字节另计。 |
| 窗口化游戏 | 本地等待指定测试事件，返回同一时刻的日志和画面。动画帧不逐帧发模型；视觉不明才追加局部图。需要逐帧精度的输入使用游戏测试接口。 |
| Cubase 工程副本 | 优先使用已确定的走带命令；本地验证播放位置推进、停止后稳定。不以一张截图或“快捷键已发送”判定成功。不能把一次切换键当作幂等的停止命令。 |
| 两个账号、两个任务 | 同一桌面不交错输入；验证窗口重建、DPI 变化、用户急停、切用户、丢回包、设备和 Host 重启。零越权、零重复副作用、零假成功；故障必须可停止、可核对。 |

每个可重复的固定流程至少 30 次热运行，单列冷启动与失败，报告 p50、p95、成功率、模型决策次数、跨机往返、两端峰值内存、磁盘及原生历史增量。**建议通过线**：同局域网、已连接、无图批次 C 相比 A 的配对耗时增量 p95 ≤ 100 ms 且不增加模型决策；控件场景 C 相比 B 的模型决策次数和传输字节中位数分别减少 ≥ 50% 和 ≥ 80%，成功率不低于基线。单列视觉场景图像取回耗时，不能通过少检查来达标。额外模拟 50/150 ms RTT；无图批次延迟应只随一次往返增加。若性能目标未达标，先定位等待、取树、序列化或模型耗时，再决定优化位置。

按序交付：**Windows 只读配对和目标识别 → 单次可验证写入、急停和断线核对 → 本地批次及两类真机工作流 → Mac 与其他引擎**。任何越权、串台、重复发送或停不下来都阻止开放控制。首版不自动更新桌面引擎，不承诺实时视频或与 Skydive 等速。

## 7. 哪些开源实现改变了设计

以下为 2026-12-15 查阅的固定源码或官方文档。日期指采样提交日期，不代表功能发布日期；只借鉴机制，不把外部项目测试当成本产品实测。

| 项目 | 采纳与取舍 |
| --- | --- |
| [ReMCP · 12-15](https://github.com/getremcp/remcp/blob/2ecfb13cf6e61937c1e129b5dcffe36abe268434/packages/client/src/agent-relay-connection.mjs)、[SelfHostDesktopMCP](https://github.com/andyching168/SelfHostDesktopMCP/blob/0d67f39aef13ce8253e9a2b7a376e9799a465d22/README.md#L3-L11) | 设备主动连接、受控重连，分离客户端 MCP 与设备链路。只传桌面计划，沿用 PI Coffee 身份与 Host，不引入第三方托管。 |
| [AgentUplink · 12-14](https://github.com/andymac4182/agentuplink/blob/4dc46f031ae8c38bebc859b5c676f5a8fb39cc13/README.md#L7-L58) | 参考设备主动 mTLS、控制与数据分离；该说明中独立 CUA 仍在规划，不当成现成引擎。 |
| [Desktop Touch MCP · 12-14](https://github.com/Harusame64/desktop-touch-mcp/blob/496692dc69767463ac2ec2a3588ee8d41d195f95/src/tools/macro.ts)、[短期引用](https://github.com/Harusame64/desktop-touch-mcp/blob/496692dc69767463ac2ec2a3588ee8d41d195f95/src/engine/world-graph/lease-store.ts) | 宏批次、过期引用；本设计另外绑定窗口代次及用户授权，拒绝跨桌面重用。 |
| [pi-agent-computer-use · 12-12](https://github.com/alexshpunt/pi-agent-computer-use/blob/f0e7d7998e9bd6258dac91602d4bd3fad888d7a5/src/windows-ssh.ts#L7-L13)、[动作回执](https://github.com/alexshpunt/pi-agent-computer-use/blob/f0e7d7998e9bd6258dac91602d4bd3fad888d7a5/docs/semantic-actions.md#L5-L15) | 分离远程命令和交互桌面，区分送达与生效。保留语义，连接改用 WSS。 |
| [Codex Code Mode](https://github.com/openai/codex/blob/f03392deb3fbe16306b951378896e81e5c55b6e4/codex-rs/core/src/tools/code_mode/delegate.rs#L535-L558)、[OpenAI Computer Use](https://developers.openai.com/api/docs/guides/tools-computer-use) | 借鉴嵌套调用、取消和动作组结束后检查；公开 API 示例与 Codex 桌面内部实现分开看。只允许受限计划。 |
| [Grok Build 官方 MCP 桥](https://github.com/xai-org/grok-build/blob/2bdd1d6a6369de0e8c68132ea4539e9abd9e14a8/crates/common/xai-computer-hub-mcp-adapter/src/bridge.rs#L1-L28)、[结构化结果去重](https://github.com/xai-org/grok-build/blob/2bdd1d6a6369de0e8c68132ea4539e9abd9e14a8/crates/common/xai-tool-runtime/src/mcp_structured_content.rs#L1-L28) | 工具按会话绑定，同一结果不同时发大段文本和等价 JSON。 |
| Grok 社区插件 bo-516：[观察](https://github.com/bo-516/computer-use/blob/0cc9b4bb418ad4adc7b39281f578a7346208d406/servers/grok-computer-mcp/src/grok_computer_mcp/handlers/observe.py#L51-L82)、[变化](https://github.com/bo-516/computer-use/blob/0cc9b4bb418ad4adc7b39281f578a7346208d406/servers/grok-computer-mcp/src/grok_computer_mcp/observe/diff.py#L97-L146)、[等待](https://github.com/bo-516/computer-use/blob/0cc9b4bb418ad4adc7b39281f578a7346208d406/servers/grok-computer-mcp/src/grok_computer_mcp/handlers/wait.py#L60-L109) | 用文本、对话框变化和本地等待决定是否补图。该插件并非 xAI 官方桌面驱动。 |
| [Oh My Pi · 12-15](https://github.com/can1357/oh-my-pi/blob/d38b8d5e20f9ebeaf2892fef4054d8edc92c2576/docs/computer-use.md#L69-L75)、[最新主线 WGC](https://github.com/can1357/oh-my-pi/blob/d38b8d5e20f9ebeaf2892fef4054d8edc92c2576/crates/natives/src/desktop/win32/wgc.rs) | 常驻 worker、串行执行与等待。上游新增原生截图路径值得与已有 Python 辅助进程对照；[我们锁定的 19.4.3](http://gitea:3000/awangs/pi-computer-use/src/commit/6183e537991461c951f8e855e84f4f2482e9abce/computer-use/package.json)不自动获得主线能力。 |
| [Microsoft HCU](https://github.com/microsoft/Hybrid-Computer-Use/blob/3dce91a97018837ea4bf5522924e6851ec2cb4a0/docs/MCP.md#L615-L658)、[Playwright](https://playwright.dev/docs/actionability)、[Windows UIA](https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-cachingforclients) | 结合批内等待、首错停止、差异回执和属性批读；HCU 支持最多 64 步，我们先用更短批次。 |
| [Peekaboo · 12-13](https://github.com/openclaw/Peekaboo/blob/67080734f7e5b18527092e284fcdb2f8b013c0dd/docs/permissions.md#L61-L77) | Mac 通用能力优先评估已授权的 GUI Bridge；Logic Pro 保留专用路径。 |
