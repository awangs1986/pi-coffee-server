# Desktop Runner 0.3.1 (built in)

See [built-in computer use](../../docs/spec/computer-use-core.md) for SSHME, Work test computers and native agent support.
Use Windows companion 0.3.1 for the [realtime controls](../../docs/spec/desktop-realtime.md).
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

1. On Windows, install the [device package](https://github.com/awangs1986/pi-coffee/tree/780590c9eec531fb8e7785a2c91518c282db1765/packages/desktop-runner).
2. PI Coffee → **桌面设备 → 生成配对码**. Run `coffee-desktop pair` on the
   target and enter the WSS address, verified fingerprint, and one-time code.
3. Run `coffee-desktop` and select the window. Control needs explicit
   permission in the local picker as well as the browser.
4. Tell Codex or Pi what to check. For example, ask it to list the
   controls in a shared window without clicking. Use `/sshme` for your own
   computer. Work tests use the configured test PC. The Host checks the
   Windows profile of the target. A standalone Chat can use a shared window
   without a test computer. Ordinary file transfers and SSH commands need no
   window, extra command or screenshot.
5. When prompted above the composer, choose the window within 60 seconds.
   **仅查看** is the default. Choose **允许操作** only if needed. Approval
   resumes the waiting inspection without resending the task. A later
   upgrade requires confirmation and a new inspection. Existing valid
   grants are reused. If Codex's own policy blocks an MCP operation, the
   Host cannot grant it on behalf of Codex.
6. Keep the tab visible. Use the stop badge or Ctrl+Alt+F9 in Windows.
   A hidden page, task switch or loss of renewals ends control. On reconnect
   open **桌面设备** or request a status check. A lost operation is matched
   only against the original device and task generation. An unknown effect
   requires inspecting the application before deciding what to do.

The Host plugin list shows the bundled version and actual listener state.
The native model can see requested screenshots, OCR and field values. The Web
tool history only shows status and step counts. Do not share sensitive
windows. A user stop invalidates the grant immediately. A missed device
acknowledgement is reported separately. Stop does not undo submitted input.

## Verification without a model

Build Server, install the companion dependencies in a separate checkout and
pass the companion package directory to the device probes. Set COFFEE_NATIVE_PROBE
to an absolute Codex executable to additionally check app-server tool discovery
and invocation in a temporary profile. They use synthetic controls, no account
or model turn. Native Windows verification is a separate foreground fixture.

```sh
node scripts/probe-desktop-runner.mjs /path/to/pi-coffee/packages/desktop-runner
node scripts/probe-desktop-web.mjs /path/to/pi-coffee/packages/desktop-runner
node scripts/probe-desktop-web.mjs /path/to/pi-coffee/packages/desktop-runner testing
node scripts/probe-desktop-web.mjs /path/to/pi-coffee/packages/desktop-runner sshme
node scripts/probe-desktop-recovery.mjs /path/to/pi-coffee/packages/desktop-runner
node scripts/probe-desktop-discovery.mjs /path/to/codex
```

Set `COFFEE_DESKTOP_MEASURE=1` for 30 paired warm measurements of a
six-step synthetic update. The output arrays give p50 and p95 milliseconds
for direct device invocation, the loopback MCP path and their paired delta.
These figures exclude the model, a physical LAN and real UI Automation.

### Native CLI and Windows probe

From a disposable WSL checkout with the built Server, set `COFFEE_NATIVE_PROBE`
and `BROWSER_EXECUTABLE` to the Codex and Chromium executables. Set
`COFFEE_WINDOWS_NODE` to the mounted Windows Node executable and
`COFFEE_WINDOWS_FIXTURE_DIR` to a Windows copy of the companion source tree
including its tests and dependencies. Use an isolated private WSL address for
`COFFEE_DESKTOP_TEST_IP`. Run `node scripts/probe-desktop-native.mjs codex testing`.
Choose `pi` or `codex` and `standalone`, `testing` or `sshme`. This uses a
loopback model fixture and a constrained SSH fixture. Windows checks its own
profile marker. Interactive runs require a visible WinForms window. Passing
`--synthetic` explicitly replaces only that window and its driver with a
memory form. This does not qualify Windows UI Automation, graphics capture,
a product application or autonomous model tool selection.

### Managed Windows targets in 1.38

For Windows SSHME and the configured Windows test computer, Host provisions
the paired assistant on first inspect. The following manual pairing instructions
remain applicable to standalone machines. No manual pairing is required for
the managed path. The desktop must be logged in and unlocked.

The immutable coffee-031.zip is built from awangs1986/pi-coffee
commit b207aeef38c225abc45b9301b2e4be44719c61c8, packages/desktop-runner.
From that package, install the locked dependencies and run
`python3 pack-windows.py coffee-031.zip`. Keep the archive and the digest in
src/host/desktop/launch.ts together. The built artifact includes the ws license.
