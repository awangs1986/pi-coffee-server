# Windows 前台验证记录

2026-12-16 UTC · [#207](https://github.com/awangs1986/pi-coffee-server/issues/207) · [设计与范围](../spec/computer-use-core.md)。

## 环境和结论

本轮使用 Server 评审提交 `d475e1f`、Windows 助手 0.3.0（GitHub `780590c`、Gitea `1f663b9`，两个文件树一致）。Windows 安装包中实际运行的组件保持不变。测试记录与生产启用分别管理。

Windows OpenSSH 服务运行在会话 0。先前的可见性检查返回 `The selected window is not visible`。在同一个测试账号已登录且未锁定的交互桌面运行助手，保留原来的窗口身份、可见性、前台与权限要求后，实体窗体验收通过。没有改变桌面权限或锁屏设置。所有前台测试只针对临时测试窗口。

| 核验路径 | 结果 |
| --- | --- |
| 离线包内自检 | `WINDOWS_UIA_OK 4 640 430`，识别测试控件、截取指定窗口、核对四步操作 |
| Codex CLI 0.177.3 | 普通 Chat、Work 测试机、SSHME 各 1 组，每组 4 步 |
| Pi 1.6.0 | 普通 Chat、Work 测试机、SSHME 各 1 组，每组 4 步 |
| D3D11 Flip | 带标题栏窗口使用 PrintWindow，无边框窗口使用 WGC |
| D3D12 | 无边框窗口使用 PrintWindow，带标题栏窗口使用 WGC |

两个原生 CLI 共 6 组。每组经真实 Chromium、Web、Host 与 Windows 设备，在一次批量操作内修改文本、勾选同步、点击应用、读回 Applied，最后从 Web 停止共享。共 24 步均有实际控件状态证据，未请求截图。模型采用本机模拟提供方，SSH 目标验证使用仅支持本次测试的受限程序。未使用生产会话或模型账号。

4 组图形验证使用独立编译的自有测试程序，静态、局部动画、暂停状态的点击合计命中 12 次。替换按钮后拒绝旧帧，黑色客户区不返回点击依据。移动和转向通过测试程序的 GamePort 确认，重复操作编号未重复发送，中途停止释放按键。此项独立验证设备能力，不能推断模型玩游戏的表现。

## 后续复测

1. 在 Windows 当前交互桌面启动安装包的 `04-check-window.cmd`。连接命令终端成功不能证明这个进程能看见已登录桌面。
2. 按 [原生探针说明](../../packages/desktop-runner/README.md#native-cli-and-windows-probe) 在该桌面打开 WSL。对每个引擎和目标串行运行探针，不传 `--synthetic`。真实窗体的成功标记为 `WINFORMS_REAL_CLI_OK`，检查四步计数和停止共享。
3. 源码测试使用带有 `test/windows-share.mjs` 的配套源码目录。若复检安装包，在独立测试副本添加该测试文件，改用安装后的模块路径。窗体脚本路径相对于助手模块所在目录解析，安装包中使用 `../../../diagnostics/windows-fixture.ps1`。本次第一次联调误用源码路径，报窗体文件不存在。修正测试目录映射后才开始统计结果。
4. 复检图形时同样只在已登录的测试桌面执行。使用测试目录中的 `DxHarness.cs` 和助手的 `GamePort.cs` 构建专用进程，运行 `test/windows-realtime.mjs`。不要用别的应用代替测试窗，不把截图或用户内容放进工单。
5. 测试结束后移除本次临时启动项。真实模型的自主选择、外部 SSH 链路、真实产品游戏、DXGI 直取和实际生产激活仍需独立验收。
