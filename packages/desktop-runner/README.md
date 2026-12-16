# Desktop Runner 0.2.1 (built in)

See [routing](../../docs/spec/desktop-routing.md) for SSHME, Work test computers and native agent support.
Use Windows companion 0.2.1 for the [realtime controls](../../docs/spec/desktop-realtime.md).
The existing v2 pairing is retained. Older v2 devices only implement the original commands. Discard the unmerged 0.1.0 preview, install into a fresh folder and pair again.

The Host includes this bridge; no Pi extension, MISHU, reverse proxy or second
model login is required. The TLS listener is **off** until explicitly configured.
See [Desktop Runner](../../docs/spec/desktop-runner.md) for scope and evidence.

## Operator setup

Use a trusted private network. On the Host (Linux with OpenSSL 3) configure:

```ini
PI_COFFEE_DESKTOP_BIND=<reachable_private_IP_of_Host>
PI_COFFEE_DESKTOP_PORT=7443
```

Do not use a wildcard or forward this port to the internet. Permit the chosen
port only from the desktop network. The address in the pairing dialog must
be reachable from the Windows machine. Start the Host with these settings.
If the port, identity directory or OpenSSL is unavailable, desktop requests
are refused; ordinary Coffee remains available. By default the identity and
device registry live in the **desktop-runner** subdirectory of the Host
session directory (fallback: ~/.local/share/pi-coffee). Keep that directory
private. Check the server fingerprint out-of-band on first pairing:

```sh
openssl x509 -in server.crt -noout -fingerprint -sha256
```

The initial Host certificate lasts 825 days and paired device certificates
last 365 days. Use the Web menu to forget individual clients. To rotate the
Host identity, stop the listener, retain the old private directory offline,
and initialize a new empty directory. All clients must re-pair.

## User setup

1. On Windows, install the [device package](https://github.com/awangs1986/pi-coffee/tree/main/packages/desktop-runner).
2. PI Coffee → **桌面设备 → 生成配对码**. Run `coffee-desktop pair` on the
   target and enter the WSS address, verified fingerprint, and one-time code.
3. Run `coffee-desktop` and select the window. Control needs explicit
   permission in the local picker as well as the browser.
4. In an idle Coffee task type `/desktop`, choose the current device and
   access, then connect. Keep the tab visible. Only the idle task's native
   process is recycled. Wait for **桌面查看** or **桌面操作**. The badge
   remains in preparation until the adapter reports the requested tool inventory.
5. Try “读取共享窗口里可用的控件，不要点击” first. Prefer inspect
   without images, then a single run using the latest view and explicit
   waits/checks. Use the top-bar stop button or Ctrl+Alt+F9 in Windows.

The Host plugin list shows the bundled version and actual listener state.
The native model can see requested screenshots, OCR and field values. The Web
tool history only shows status and step counts. Do not share sensitive
windows. A user stop invalidates the grant immediately. A missed device
acknowledgement is reported separately. Stop does not undo submitted input.

## Verification without a model

Build Server, install the companion dependencies in a separate checkout and
pass the companion package directory to both probes. Set COFFEE_NATIVE_PROBE
to an absolute Codex executable to additionally check app-server tool discovery
and invocation in a temporary profile. They use synthetic controls, no account
or model turn. Native Windows verification is a separate foreground fixture.

```sh
node scripts/probe-desktop-runner.mjs /path/to/pi-coffee/packages/desktop-runner
node scripts/probe-desktop-web.mjs /path/to/pi-coffee/packages/desktop-runner
node scripts/probe-desktop-discovery.mjs /path/to/codex
```

Set `COFFEE_DESKTOP_MEASURE=1` for 30 paired warm measurements of a
six-step synthetic update. The output arrays give p50 and p95 milliseconds
for direct device invocation, the loopback MCP path and their paired delta.
These figures exclude the model, a physical LAN and real UI Automation.
