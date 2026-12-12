# Native Agent integration

Current P1 contract: [Agent availability](workbench-p1.md#agent-availability).

## Google Antigravity CLI

[Antigravity](antigravity-cli.md) adds a native ACP Agent to Chat and Work. Its
version, authentication, settings and capability boundaries are defined in that
contract.

## Codex 0.177.3 and Astra 6.3 — 2026-12-12

The qualified stable CLI is 0.177.3. Native `model/list` supplies
`gpt-6.3-astra` and its `persistent` reasoning option after `ultra`.
The owner-retired GPT-5.6 family is excluded from selectable models. Existing
thread selections remain visible as current metadata without being re-added to
the choices or silently replaced.
Both the model menu and reasoning menu use native per-model capabilities;
the footer abbreviates persistent as `per`. Store and resume the exact selection.
Existing conversations retain their choices. New-task default remains
`gpt-6.2-sol` with medium reasoning, as previously selected by the owner.
Astra 6.3 availability does not authorize automatically enabling persistent mode
or creating/delegating model work during release qualification.

This release includes prepared Work route/draft recovery and the durable
text-only first-prompt receipt from the first-message follow-up (#161).
MISHU remains disabled. The 272K/maximum context presets, native search,
authentication, unrestricted permissions and separate Pi packages are preserved.
Use a separate pinned CLI runtime for rollback; activation and exact-commit
verification are separate from package installation.

## Codex 0.170.0 and GPT-6.2 defaults — 2026-11-18

Tracking: [Server #168](https://github.com/awangs1986/pi-coffee-server/issues/168).
The readiness allowlist accepts stable Codex CLI 0.170.0 alongside previously
qualified versions; unknown patch and prerelease versions remain unavailable.
Installed protocol and model-catalog qualification is required before activation.

The owner-selected deployment default for new Codex tasks is `gpt-6.2-sol`,
with `medium` reasoning. `gpt-6.2-astra` is another native catalog choice.
Coffee discovers both through `model/list`, without maintaining a parallel
hardcoded model registry. Native availability does not guarantee provider quota.
Retain per-conversation model, reasoning, speed and context settings on resume;
an upgrade must not replace existing selections with the new default. Explicit
choices in an unsent draft also remain choices rather than being silently reset.

Use a separate exact-version CLI runtime and wrapper. Preserve native login,
provider endpoint/capabilities (including standalone search), unrestricted native
permissions and the existing 272K / nominal 500K context choices. This upgrade
does not enable the upstream 1M option, change Pi or migrate historical tasks.
The pinned Handoff preparation model remains a separate setting. Broader Goal
budget/inventory work remains tracked by #163.

Installation, source publication and loaded-Host activation are separate gates.
Do not replace a running native process to refresh its catalog. A compatible Host
and its pinned command must be activated in an authorized maintenance window;
then verify scoped engine discovery and model defaults without starting a model
turn. [Qualification evidence and activation boundary](../reviews/codex-0170-sol62-20261118.md).

## Codex native search qualification — 2026-11-09, Server #166

Native CLI identity alone does not prove that a configured provider exposes every
native tool. Preserve the owner's native configuration and qualify the selected
provider, CLI version and model together. Coffee must not replace Codex search
with Pi search tools or add a search prompt to ordinary Chat.

Codex 0.163.0 Responses Lite models require the standalone search executor. A
custom provider alias pointing to the official Codex endpoint can report
`webSearch: true` through App Server while omitting that executor. If the alias
is not recognized as the built-in OpenAI provider and does not use supported
actor authorization, the selected provider needs
`supports_standalone_web_search = true`. Do not infer this opt-in for arbitrary
third-party endpoints or override an explicit `web_search = "disabled"` policy.

Repair the owner-selected native provider configuration with a private backup
and validate that only the intended field changed. No modified CLI, additional
model proxy, broader command permissions or Host search implementation is needed.
Existing native processes may retain loaded settings: an authorized Host restart
is separate from writing the file. Browser reconnection alone does not prove
native configuration reload. Tool discovery and invocation are separate gates;
a provider-capability response or a model-written link is insufficient acceptance.
Require a native search completion with actual results. See [the diagnosis and
verification evidence](../reviews/codex-native-search-20261109.md).

## Preparation adapter boundary — accepted refactor, 2026-11-06

The [durable preparation contract](task-preparation.md) owns create-chat, create-work, native-fork and handoff-fork orchestration. Agent adapters supply bounded native operations, operation/turn-bound receipts and ownership-aware cleanup; prompt acknowledgement is not turn completion. Readiness inspects only the selected scoped engine. Preserve the supported engine matrix, native permissions, preparation restrictions and repository-free Pi/Codex Chat rules. Takeover and manual compression retain their separate contracts. The replacement was activated in 0.94; 0.84 remains the historical pre-refactor baseline.

> Current Work engines: Pi, Codex CLI, Claude Code, Cursor, Grok Build and Antigravity. [Cursor/Claude](cursor-claude.md) and [Grok](grok-build.md) supplement the initial M0–M5 contract. Read their actual-account and capability limits before claiming parity. Current refresh: published main `789a0d1` plus local candidate `e7f8ce5`; [weekly evidence and remaining gaps](../reviews/spec-freshness-20261013.md).

Initial milestone status (2026-09-23): **M0–M5 implemented, merged and deployed**. This dated status does not certify later Cursor/Grok integrations or current upstream accounts. See [M5 deployment evidence](../reviews/native-agents-m5-20260923.md) and [supported capabilities](../deployment/native-agents.md).
Date: 2026-09-23. Owner decisions were synthesized from the current discussion.
Tracking: [Agent #48](http://gitea:3000/awangs/pi-coffee/issues/48). Browser delivery: [Server #6](http://gitea:3000/awangs/pi-coffee-server/issues/6).
Parent: [Agent map](http://gitea:3000/awangs/pi-coffee/issues/1).

## Problem Statement

Browser Users want to use their own authenticated Codex and Claude Code installations through the existing PI Coffee Browser Shell, while retaining each engine's native behavior. Before this integration the Host owned Pi Sessions, the Browser Shell understood Pi-specific Events, and runtime setup injected Pi-specific configuration. Replacing a launch command would not correctly handle native history, identity, lifecycle, or capabilities.

Users also need the same Gitea workflow regardless of engine: choose a Project and starting branch, receive an independent Checkout, edit code, inspect changes, create a Checkpoint, and open a pull request. They should not need a second workspace manager, shared writable clone, or redesigned interface.

## Solution

The User VM Host has engine-specific Adapters for Pi, Codex, Claude Code, Cursor, Grok Build and Antigravity. Keep one Browser Shell, the transparent Web Server, existing Gitea identity and routing, and the existing Workspace and file services. Each Task remains one Conversation on one User VM with one stable Workspace, and additionally binds to one Agent Engine and its own native Session identity.

Pi retains the existing PI Coffee customizations. Codex and Claude Code retain their native prompts, tools, Skills, context management, configuration, authentication and permission behavior. The platform translates supported interactions and displays capabilities; it does not rebuild their agent loops or inject the Pi Harness. Users authenticate through each installed engine's own supported flow in their User VM.

This maintained contract is implemented for the version-pinned interfaces; live installation, login, quota and advertised capabilities still gate each engine. [M5 deployment evidence](../reviews/native-agents-m5-20260923.md) distinguishes production Browser/API acceptance from deterministic fixtures and records the remaining optional capability limits.

## User Stories

1. As a Browser User, I want to select an installed Agent Engine when creating a Task, so that I can use Pi, Codex, or Claude Code in the same Browser Shell.
2. As a Browser User, I want Pi to remain the default for existing Tasks, so that upgrading does not reinterpret my conversations.
3. As a Browser User, I want a Task's engine to remain fixed, so that reopening it always resumes the correct native Session.
4. As a Browser User, I want unavailable engines to have an explanatory state, so that a missing installation does not produce a broken Task.
5. As a Browser User, I want the engine name to remain visible without an additional permanent toolbar, so that the interface stays clean.
6. As a Browser User, I want the existing three-pane layout to remain, so that adding engines does not change how I navigate.
7. As a Browser User, I want to choose a Gitea Project and starting branch, so that each engine starts from the intended code.
8. As a Browser User, I want every code Task to receive an independent clone and Conversation Branch, so that simultaneous Tasks do not share local Git state.
9. As a Browser User, I want a Pi or Codex local Chat Workspace without a Repository, so that conversations and their attachments still have a dedicated directory.
10. As a Browser User, I want Workspace type and native engine mode to remain distinct, so that choosing a directory does not silently alter agent behavior.
11. As a Browser User, I want VM identity, Project, complete local path, actual branch and synchronization status to remain available, so that I know where work happens.
12. As a Browser User, I want rename, refresh and reconnect to retain the same Workspace, so that my local work remains stable.
13. As a Browser User, I want failed creation to retain a recoverable identity, so that retries do not create duplicate clones or native Sessions.
14. As a Browser User, I want to send prompts and receive streamed responses, so that the native engine is usable from the browser.
15. As a Browser User, I want default Compact dialogue/results and optional Detailed tool activity, with necessary errors and questions preserved in both, so that I can read conversations without losing execution evidence. See [display modes](conversation-delivery.md) for the local v0.24 candidate.
16. As a Browser User, I want unsupported controls hidden or disabled with a reason, so that the UI does not promise unavailable features.
17. As a Browser User, I want model and reasoning controls to reflect the selected engine, so that Pi settings are not presented as universal capabilities.
18. As a Browser User, I want native user-input and permission requests to be actionable, so that execution does not stall invisibly.
19. As a Browser User, I want browser disconnects to leave native work running, so that network interruptions do not cancel Tasks.
20. As a Browser User, I want reconnection to show native history and current run state, so that I can continue without submitting a duplicate prompt.
21. As a Browser User, I want uncertain delivery reported honestly, so that an interrupted connection does not cause automatic resubmission.
22. As a Browser User, I want the stop action to target only my Task, so that another Task is not interrupted.
23. As a Browser User, I want background work distinguished from a completed foreground response, so that I know whether the Workspace still has writers.
24. As a Browser User, I want unsupported queueing or steering made explicit, so that messages are not silently lost or given different semantics.
25. As a Browser User, I want original attachments saved in my Task's Workspace, so that files survive reconnects independently of inline model input.
26. As a Browser User, I want image delivery to follow the engine's actual capabilities, so that unsupported images are not falsely reported as seen.
27. As a Browser User, I want to preview and download artifacts through the existing scoped file service, so that switching engines does not change file ownership.
28. As a Browser User, I want code changes displayed through ordinary Git state, so that review does not depend on a particular engine's tool names.
29. As a Browser User, I want platform Checkpoint and push operations to confirm the remote SHA, so that a local commit is not mistaken for synchronized code.
30. As a Browser User, I want platform-created pull requests to use Gitea, so that the workflow does not depend on an engine's GitHub integration.
31. As a Browser User, I want branch drift and disconnected remote checks shown truthfully, so that the platform does not push the wrong branch.
32. As a Browser User, I want archive to retain native history and local files, so that hiding a Task does not destroy its data or stop its work.
33. As a Browser User, I want permanent cleanup to identify retained and removed data, so that native history or attachments are not silently lost or falsely claimed deleted.
34. As a Browser User, I want code continuation to create a new Task from a verified remote Checkpoint, so that another engine can continue the code without pretending to inherit another engine's context.
35. As a VM owner, I want Codex and Claude Code to load their own native settings, so that PI Coffee does not redefine their design.
36. As a VM owner, I want Pi's prompts, LSP, tool discovery, plugins and compaction policies confined to Pi, so that enabling another engine does not inherit those customizations.
37. As a VM owner, I want authentication to complete through the engine's official flow, so that PI Coffee does not collect my provider login credentials or subscription tokens.
38. As a VM owner, I want native authentication and configuration isolated from the Pi Relay, so that my native CLI uses its intended upstream connection.
39. As a VM owner, I want missing or expired authentication reported without deleting the Task, so that I can sign in and resume my work.
40. As a VM owner, I want version upgrades tested before activation, so that a protocol change does not damage existing Sessions.
41. As a maintainer, I want the existing public Host interface to remain the primary test boundary, so that adapters can change without tests depending on their internals.
42. As a maintainer, I want legacy Pi clients and Tasks to remain compatible during rollout, so that adopting a new engine does not require simultaneous replacement of every component.
43. As a maintainer, I want engine health failures contained within the affected engine or Session, so that Pi and other running Tasks remain available.
44. As a maintainer, I want evidence to distinguish API tests, native CLI tests and deployment, so that specification publication is not mistaken for delivered support.

## Implementation Decisions

1. **NE-01 — Repository ownership.** Under [ADR-0021](../adr/0021-pi-only-source-authority.md), this Server repository owns Browser, Web gateway, Relay, Host and all native Adapters. Host owns execution, native lifecycle, protocol and durable task data; Web authenticates and forwards. Pi-only packages belong to `pi-coffee`; MISHU is the explicit independent-repository exception in [REPOSITORIES.md](../../REPOSITORIES.md). The frozen V5 baseline remains historical.
2. **NE-02 — Native-engine boundary.** Introduce the Agent Engine and Agent Adapter concepts around the existing Pi Adapter interface. Common operations include start/resume, prompt, Events, history projection, current run state, supported cancellation and native interaction responses. Engine-specific operations are capability-gated. Avoid either forcing all engines to emulate Pi or building three unrelated Host protocols.
3. **NE-03 — Pi customization isolation.** Preserve Pi's current Chat/Work policies, prompts, tools, LSP Skill/CLI integration, plugins, search/subagent configuration and native automatic compaction plus experimental manual Handoff. Move automatic Pi configuration injection behind the Pi Adapter. Do not install or inject those customizations, system prompts, tool restrictions, environment overrides or Relay routing into Codex or Claude Code. Existing ordinary project instructions remain subject to each engine's native discovery rules; the platform must not synthesize Pi instructions into another engine's project configuration.
4. **NE-04 — Native permissions.** Preserve the trusted User VM owner deployment and its existing Git/file service boundaries. No new PI Coffee command sandbox or approval tier is introduced. This does not remove Codex or Claude Code's own permission, approval, trust or sandbox behavior, and the platform must not automatically enable bypass settings. Surface supported native requests and use native user configuration without rewriting it to imitate Pi.
5. **NE-05 — Stable identity.** Persist the selected engine, native Session identifier when established, owning VM, Workspace identity and creation/binding state. A native Session identifier is scoped by engine and VM; it is not assumed to equal the platform Conversation ID. Existing records without engine metadata resolve to Pi. Keep native identity out of authorization decisions supplied by the browser. A missing native transcript must produce a recoverable error, not an empty replacement Session.
6. **NE-06 — Engine creation and explicit takeover.** New Work tasks choose any ready Host-advertised engine. Ordinary creation retries, reconnects, model changes and archive/restore preserve the engine and native binding. Only the owner-confirmed [Work Pi/Codex takeover](agent-takeover.md) may replace the active binding, after drift consent and successful reconstruction in a fresh native session. Chat remains on its selected Pi or Codex engine and cannot upgrade; Claude, Cursor and Grok are not switchable. Persist authoritative native IDs; never resend uncertain prompts or silently fall back to another engine. Validate the registered workspace before starting an Agent.

7. **NE-07 — Workspace identity versus mode.** Keep Chat and Project Workspace semantics, independent clones, assigned branches, paths and file ownership unchanged. The existing Chat/Work product labels must not claim that Codex or Claude Code is running Pi's Chat/Work policy. Native planning, reasoning or permission modes are native capabilities, not automatic translations of Pi slash commands. A native mode change does not move the Workspace.
8. **NE-08 — Codex transport.** Prefer the installed native Codex App Server using its documented local stdio protocol behind the Host. Keep the process and native history in the User VM and translate thread/turn/item lifecycle into the common Host contract. No MCP layer or externally exposed Codex listener is required. Pin and record the verified CLI/protocol version; generate or consume version-appropriate schemas where provided. Experimental upstream interfaces are a version-validation requirement, not a claim of stable support across arbitrary releases.
9. **NE-09 — Claude Code transport.** Run the unmodified official Claude Code CLI through a documented programmatic/streaming interface supported by the pinned release. Preserve native tools, prompt behavior, project/user settings, native history and official authentication. Validate stream delivery, continuation and cancellation before choosing the concrete transport. Do not use screen scraping, undocumented provider endpoints, extracted subscription tokens or a patched binary. If a required operation lacks a supported interface, report its capability as unavailable and record the precise gap rather than inventing equivalent behavior.
10. **NE-10 — Authentication and service boundary.** Continue using Gitea identity for the Browser Shell and fixed VM routing. The Host OS owner authenticates each native engine through its official flow on the configured execution machine. Web identities do not imply separate provider logins; per-Conversation application scoping remains required. The CLI manages its own credential storage and provider requests; Browser Shell, Web Server and Host must not extract, pool or intermediate provider passwords, subscription credentials or session tokens. Coarse engine/authentication readiness may be exposed through supported status interfaces without credential contents. Provider authentication recovery is not Gitea logout and must not erase Workspace or history.
11. **NE-11 — Native CLI versus SDK.** The selected Claude route is a remote interface to the user's own unmodified CLI. The third-party ClaudeCodeUI implementation is technical prior art, not authorization or proof of equivalent authentication rights. Do not substitute an Agent SDK product using subscription credentials. Any later SDK design needs its own supported API-key/cloud-provider authentication and explicit scope decision. Native authentication does not exempt the product from applicable service terms; no claim of blanket legal approval is made.
12. **NE-12 — Capability discovery.** Host reports configured engines, installation/version/readiness and per-engine support for history, cancellation, native questions/approvals, models, reasoning, images, queueing/steering, compaction and background-work state as applicable. Distinguish unsupported, unauthenticated, unavailable and temporarily failed. Never fabricate Pi-compatible model lists, token costs, permission states or command catalogs. Model selection is separate from Agent Engine selection: list only models supported by the bound engine, and allow changes only where its native capabilities permit them. A model/provider name never changes the Task's engine; for example, selecting a supported Claude model within Pi still uses Pi, not Claude Code. Do not represent another Agent Engine as a model-menu option. Readiness checks must not trigger paid model turns. Complete histories and secrets stay in the User VM.
13. **NE-13 — Public interface compatibility.** Extend the existing Host HTTP/WebSocket interface additively with engine selection, stable binding metadata and capability information. Supply engine-neutral presentation Events for new engines while retaining the deployed Pi vocabulary during migration. Normalize responses in the owning Host Adapter, not in the gateway. Capable browsers may request new engines; older clients keep working with Pi and receive explicit unsupported-operation responses instead of misleading Pi-shaped data for a non-Pi Task. Document concrete schemas and version negotiation before implementation is considered complete.
14. **NE-14 — Lifecycle and delivery.** The Host owns runs independently of viewers. Browser/gateway disconnect only detaches a Bridge; it does not interrupt the CLI. Reconnect reconstructs completed history from the native source plus a bounded in-flight replay and authoritative run state. Host restart or CLI failure must distinguish idle, running, interrupted, awaiting input and unknown state. Do not automatically replay uncertain prompts or restart interrupted model work. Acknowledged receipt is separate from successful run completion.

    Codex model and reasoning choices acknowledged through the Web controls survive Host/native-process restart, including a choice made after the last completed turn but not yet used. Host saves these choices atomically in user-scoped, per-native-thread metadata alongside the context preset before acknowledging success. A failed save leaves the previously confirmed choice in effect. Context preset changes and native rebinding retain the selected model and effort. Host model defaults apply to new threads; existing threads without saved Web choices retain their native selection. This metadata does not replace native history, alter account settings, or affect Pi/Claude. See [Server #30](https://github.com/awangs1986/pi-coffee-server/issues/30).
15. **NE-15 — Native interaction and cancellation.** Correlate responses with the correct Conversation, native run and outstanding request; reject stale or cross-Task responses. Preserve native approval meaning and never auto-approve because Pi has no platform permission prompts. Cancellation uses a supported native operation and waits for a terminal state before claiming completion. One Task's stop/disconnect must not kill another Task or an unrelated shared process. A completed foreground answer is not proof that background writers have stopped.
16. **NE-16 — Gitea reuse.** Keep the existing CodeForge and ordinary Git operations for Project registration, branch selection, independent cloning, status/Diff/Checks, Checkpoint, remote-SHA confirmation and Gitea pull requests. Launch every engine in its registered Workspace. Preserve the existing Conversation Branch authority, branch-mismatch detection and offline/stale states. The engine may perform ordinary Git through its own tools; platform status reads actual repository state afterward. Platform PR creation does not depend on a provider's GitHub-specific integration. An existing code Checkpoint can seed a new Task using another engine without transferring native history.
17. **NE-17 — Writers and destructive lifecycle.** Replace Pi-specific lifecycle assumptions with adapter-reported foreground/background state at existing workspace-operation guards. Unknown writer state must not be treated as idle. Checkpoint, PR and permanent cleanup must not race active writers; retain the current behavior of rejecting/deferring these actions with an actionable reason. Archive remains non-destructive and does not stop already-running work. Before cleanup, quiesce all owned writers and uploads, verify the exact native binding, and honor explicit local/history deletion scope. If native history deletion cannot be safely supported, report retained data or block that requested complete cleanup; never report complete erasure.
18. **NE-18 — Files and native data.** Reuse the scoped streaming upload, preview, artifact and download interfaces. Retain original bytes before submitting selected inline images; pass only explicitly selected files/references supported by that engine. Native transcripts and credential stores remain in their native User VM locations, associated by the binding; they need not be moved into the Checkout. Preserve platform-owned data exclusions. Distinguish native secrets/runtime state from legitimate versioned project instruction or Skill files; do not blanket-ignore or delete all engine-named project configuration.
19. **NE-19 — Minimal Browser Shell change.** Keep the task list, conversation/composer and changes panel. Add compact engine selection to the existing new-task entry and a compact engine indicator with explicit Pi/Codex Work takeover for eligible existing Tasks. Gate controls by capabilities and keep Workspace type, engine identity and native mode distinct. Pi-specific controls remain Pi-only. Do not introduce another navigation system, VM manager or theme redesign.
20. **NE-20 — Upgrade and rollout.** Register only configured native installations and record verified versions; do not install, authenticate, upgrade or replace a user's CLI as a side effect of creating a Task. Deploy a backward-compatible Host before enabling new Browser Shell controls. Test Pi regressions throughout. Rollback disables new engine creation while preserving bindings, directories and native transcripts; unsupported existing Tasks remain visible with a clear state. Server rollout depends on the Agent public contract, not on copying implementation internals.

## Testing Decisions

1. **Primary seam.** Prefer the existing public Host HTTP/WebSocket seam for one shared black-box contract suite parameterized by engine. Drive public requests and inspect public responses plus authorized filesystem/Gitea results. Do not assert adapter class names, internal call counts, private transcript formats or speculative output wording. Use deterministic fake native processes/transports for protocol faults and races, rather than paid model calls for every case.
2. **Existing prior art.** Reuse the Host server, protocol, Pi Adapter, Conversation Workspace, Gitea client/workspace, transfer and lifecycle test patterns. The Server already has authenticated HTTP/WebSocket gateway tests and Browser Shell continuity tests. Extend those existing boundaries; do not introduce a second generic test framework or a separate suite for every UI component.
3. **Browser coverage.** Add targeted tests through the real Browser Shell controller for engine selection, capability gating, native request dialogs and reconnect errors. Reuse current responsive-layout probes to show that the three-pane layout remains intact. These complement the main Host contract; they do not replace it with mocked-success screenshots.
4. **Small real-engine acceptance.** For each new engine, use the owner's installed, officially authenticated CLI and a disposable/synthetic Gitea Project. Run one short code task and one local-file task, proving prompt/tool streaming, registered cwd, original attachment handling, reconnect/native resume, a targeted stop, platform Checkpoint/PR and archive/restore. Reuse deterministic tests for the failure matrix; no repeated paid-run matrix, new VM provisioning, destructive snapshot rehearsal or exhaustive performance certification is required.
5. **Version and native fidelity.** Capture the engine version, integration transport and credential-free launch/configuration evidence. Prove Pi customization is absent from the other engines' launch setup and that required native settings are loaded by the documented mechanism. If semantic fidelity or a native operation cannot be observed at the supported interface, report that boundary explicitly rather than asserting equivalence to the terminal UI.

| Acceptance ID | Observable result |
|---|---|
| NE-AC01 | Legacy Pi Tasks retain engine, native history, Workspace and current Chat/Work behavior after migration; no new default routing is introduced. |
| NE-AC02 | A new Task records Pi, Codex or Claude Code and one Workspace, then binds the authoritative native ID; duplicate creation and uncertain-start recovery do not create another clone or resend a prompt. Implicit engine changes are rejected, leaving the original binding intact; explicit Work takeover follows its separate consent and transaction contract. |
| NE-AC03 | Same native IDs from different engines cannot cross-open history, authorize files or receive each other's responses. |
| NE-AC04 | Missing CLI, unsupported version or missing authentication produces an actionable state with retained Task data and no fallback to another engine. |
| NE-AC05 | Each engine receives the registered cwd and its own native configuration; Pi prompts, Skills, LSP injection, Relay overrides and permission bypasses do not leak into the other engines. |
| NE-AC06 | Text/tool Events stream in order and surface failures; unsupported queueing, images, compaction or controls are explicit rather than acknowledged as successful. Model selection is scoped to the bound engine and cannot change it. |
| NE-AC07 | Refresh and gateway disconnect leave the same run alive; reconnect/resume recovers native history and status without duplicate prompts or false completion. |
| NE-AC08 | Host/native-process failure marks interrupted or unknown work honestly; restarting the Host does not automatically repeat a model turn. |
| NE-AC09 | Native questions/approvals route to the owning Task; stale answers are rejected and unanswered requests remain visible on reconnect when supported. |
| NE-AC10 | Stop affects only the requested run; terminal status and background activity are distinguished, including delayed completion and unsupported child-state reporting. |
| NE-AC11 | Original file bytes survive upload/download and reconnect in the owning Workspace; wrong-user/VM/Conversation access is rejected for every engine. |
| NE-AC12 | Two Tasks using the same Project, including different engines, get independent clones and branches; Project type does not inject Pi runtime mode. |
| NE-AC13 | Diff and actual branch reflect native edits; Checkpoint confirms the Gitea SHA and PR targets the correct Repository/branches; drift/offline state cannot appear synchronized. |
| NE-AC14 | Checkpoint, PR and cleanup reject/defer active or unknown writers; ordinary platform locks are not presented as restrictions on the VM owner's own commands. |
| NE-AC15 | Archive retains files, native history and existing work; explicit cleanup affects only the verified binding and reports partial failure or retained native data truthfully. |
| NE-AC16 | Code continuation creates a new Task/branch from a verified remote SHA, with no claim of native context migration or unversioned-file transfer. |
| NE-AC17 | Old Pi clients continue operating, new clients handle old Hosts, and unsupported new-engine operations fail clearly; gateway forwarding remains transparent. |
| NE-AC18 | Provider credentials and transcript bodies do not appear in central persistence, logs, Issues or test evidence; the native-login route is not silently replaced by an SDK subscription-token route. |

Run the documented repository checks from a fresh clone before implementation acceptance. Record the exact revisions, versions, commands, minimal real-engine results and unverified capabilities in the implementation Issues. Creating this SPEC or passing the existing Pi suite does not satisfy native-engine acceptance.

## Out of Scope

- Unverified native CLI versions and provider/model combinations outside the recorded release.
- Sharing one native Session between engines, changing a Task's engine outside explicit Work takeover, converting native transcript formats or transferring live model context across VMs.
- Rebuilding Codex or Claude Code prompts, tools, Skills, context management, permission behavior or internal agent loops with Pi components.
- Modifying the Claude Code binary, scraping its UI/private provider endpoints, provider credential pooling, subscription-token relays, quota resale, or offering provider login forms owned by PI Coffee.
- A Claude Agent SDK product that reuses subscription login; such a route requires a separate scope/authentication decision.
- Automatically adding Pi's LSP integration to other engines, forcing MCP, or requiring additional externally reachable engine services.
- Replacing the current layout, adding platform worktrees/local merge orchestration, or adding VM/container lifecycle management.
- Complete parity with every native terminal feature, a complete history-cache redesign, or unrelated frontend backlog features.

## Codex local readiness correction — 2026-10-06, Server #82

Codex readiness checks its supported native `login status` command before reading
account metadata. Exit 0 means locally configured credentials, not guaranteed
upstream acceptance or an unexpired subscription. Exit 1 permits the existing
`account/read` check (refresh disabled) so an authentication-free custom provider
can remain available without an OpenAI login. Other status-command failures and
timeouts remain unknown and unavailable. Neither output nor account details are
returned to the Browser or logged.

A delayed `account/read` must not disable an otherwise configured Codex login or
prevent opening its conversation and reading models. Native provider failures
remain authoritative during execution. This change does not retry/replay prompts,
edit credentials, change supported versions or extend request deadlines.

Acceptance: authenticated HTTP engine discovery plus WS open/model reads with
unavailable account metadata; missing login rejection; authentication-free provider
compatibility; status-command failure remaining unknown. See
[Server #82](https://github.com/awangs1986/pi-coffee-server/issues/82).
- Claiming legal approval from open-source availability, a third-party UI example, or the user's ownership of an account alone.

## Further Notes

- Implementation is divided into [M0–M5](../development/native-agents-m0-m5.md), with one delivery Issue per milestone. Native transport feasibility precedes Adapter acceptance; source research does not count as a completed real-engine probe.

- [ADR-0013](../adr/0013-native-agent-engines.md) records the engine boundary and the scope refinements to earlier Pi-specific decisions. The [Pi Agent contract](./pi-agent.md), [Gitea Workspace contract](./gitea-workspaces.md) and [Conversation Workspace contract](./conversation-workspaces.md) remain authoritative within their respective scopes.
- The main implementation Issue is [Agent #48](http://gitea:3000/awangs/pi-coffee/issues/48); the separate Server Issue is [Server #6](http://gitea:3000/awangs/pi-coffee-server/issues/6). The Agent public contract is a prerequisite for Server activation. Existing frontend fixes remain a separate review; this feature does not merge or deploy them implicitly.
- Read implementation state from code and acceptance evidence. The implemented Host factory, lifecycle guards and Browser Shell now consume the additive engine contract. The dated evidence identifies tested behavior and remaining capability limits.
- The testing seam was presented to the owner during synthesis. The default is public-interface regression plus a small real-engine smoke, consistent with the owner's preference for proving the workflow without excessive testing; broader execution remains an implementation choice only if a demonstrated failure warrants it.
- Sources inspected on 2026-09-23: [Codex App Server](https://developers.openai.com/codex/app-server), [Claude Code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), and [Claude Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview). The distinction between an end user's official login to hosted unmodified Claude Code and third-party SDK authentication must remain explicit. Applicable terms should be rechecked before release; this SPEC is not a provider's written approval.
- [ClaudeCodeUI runtime at revision 6c51fcaa76c250af70561fad7312c5a7f841a733](https://github.com/siteboon/claudecodeui/blob/6c51fcaa76c250af70561fad7312c5a7f841a733/server/modules/providers/list/claude/claude-runtime.provider.js) demonstrates streaming, native ID mapping and interruption through the Agent SDK. It is technical prior art only; this SPEC neither adopts its authentication path nor copies its implementation. The selected native CLI transport and pinned-version verification are recorded in the implementation evidence and deployment runbook.

## Historical Pi-only Chat creation — owner correction, 2026-09-23

Superseded for Codex creation by [repository-free Chat](#repository-free-codex-chat--2026-10-08-server-98). The dated decision below explains the previous restriction.

Agent #60 / Server #4 supersedes engine-independent Chat creation. New Chat
Tasks default to Pi and reject Codex/Claude at the Host HTTP creation boundary
before persisting a workspace. Work supports the five Host-advertised engines with a Gitea/GitHub
Project and independent Checkout. Engine bindings change only through the explicit Work takeover contract. Native local
tasks created before this correction remain accessible; their identity, files
and history are not migrated or relabeled by this change.

Pi account import into Web Server is a possible future direction only. No
credentials move in this change; native Codex/Claude authentication and VM data
ownership remain unchanged.


## Repository-free Codex Chat — 2026-10-08, Server #98

The owner reopens Codex Chat. A new Chat defaults to Pi and may select available
Codex before creation; Claude, Cursor and Grok remain Work-only. Host advertises
`chatEngines`; a Browser connected to an older Host treats missing metadata as
Pi-only. Native authentication/readiness still gates Codex. No repository, forge
permission, Project or Git clone is required. Directory and attachment ownership
use the existing per-user task bundle. Creation retries preserve the chosen engine.
Chat cannot upgrade to Work or use Agent takeover. Nonempty native threads retain their binding across archive/reopen, along with
cwd, history and acknowledged model settings.

Codex Chat retains native Codex prompts, tools, Skills, authentication and question
transport. It does not load Pi Harness or automatically activate MISHU. Coffee
supplies no Work environment, project/Fork or test-runner guidance. Native user
configuration and the existing Web question-delivery bridge remain intact; Pi's
zero-system filtering is not applied to Codex's provider payload.

The native catalog determines selectable models, including Luna when available;
Coffee does not fabricate a model list or guarantee provider access. Users select
model, reasoning (default medium) and context preset before the first message.
The first message waits for acknowledged settings; failures retain the draft.
Selections survive native/Host restart without another conversation's defaults.

Context Usage exposes one-click clear without confirmation for supported engines.
`contextResetEngines` advertises exact support; older Hosts default to Pi support.
Clear requires an idle, unarchived Chat, an exact expected native ID and a unique
operation ID. Host prepares an empty native thread, applies model/effort/context
and title, checks emptiness, and atomically changes the binding. Failed preparation
keeps the original active binding. Old native records and local files are retained;
no vendor session file is rewritten or transcript replayed. Repeating an accepted
operation is idempotent; a stale expected binding is rejected. An empty Codex thread
may also be replaced by native context-preset selection: Host fences this against
the previous binding and retains the retired native ID.

Acceptance: `test/native-engines.test.ts` (HTTP creation/retry/unsupported engines),
`test/native-agents.test.ts` (draft Luna ACK ordering and one-click clear),
`test/codex-chat-http.test.ts` (production Host entry, native JSON-RPC, guidance,
model/effort/context, archive/restart and reset), plus existing scope, attachment,
Pi Chat and streaming responsiveness regressions. CLI fixtures do not establish
real-account model acceptance. Source verification is separate from deployment.


Native Codex can discard an entirely empty thread when its process closes
(observed with 0.159.1 and the reported 0.163.0 deployment). Coffee records a
Host-owned `nativeContextEmpty` marker on new Codex Chat, new Codex Work and
explicit Chat clear. Both this authority and the exact native ID's `emptyContext`
settings proof must agree before a recognized missing-thread/missing-rollout
response can recreate empty context. Confirmed settings and the same Conversation
and workspace are retained; no historical input is replayed. Prompt admission
revokes the Host marker durably before native dispatch. Once any prompt was admitted,
or for unproven legacy/imported/Fork/recovery records, missing history remains an error.
Authentication, timeout and arbitrary native errors never trigger this recovery.
Old IDs are retained, and the cleared title stays available in task metadata.

Server 0.98 also recognizes an older prepared Work that omitted the marker only
when its completed `create-work` receipt matches the current task/native binding,
native-binding and cleanup stages completed, and no prompt/run, Fork, takeover,
reset, recovery or prior binding replacement is recorded. This is a derived read
projection until an actual rebind saves the marker; listing never launches an
Agent or migrates unrelated tasks. [Preparation contract](task-preparation.md#codex-empty-work-binding-098).


A fresh native thread can report an unmaterialized or missing-source-rollout
paginated history before its first input. Only those exact ID-bound responses for
a fresh or explicitly proven unused native session are treated as empty; after
native input or on unknown resumed history the error surfaces. `scripts/probe-codex-chat-native.mjs`
checks installed native empty recovery, Luna/medium/500K and revoked recovery,
without any model turn. `scripts/probe-codex-chat.mjs` checks desktop/mobile draft
creation in the actual Browser, using synthetic HTTP/WS.


The adapter also persists an `emptyContext` proof in its existing per-thread
settings sidecar. Model/effort/context changes retain that proof only before any
native input; native prompt admission durably revokes it before `turn/start`.
When a Host supplies an empty-recovery authority, its current scoped decision
must also permit treating resumed native history as known empty. Old sidecars
without this Boolean are unproven, and an admitted request is not replayed after
clear. The native settings file remains Coffee-owned; vendor history is unchanged.


## Codex speed (2026-10-13 candidate, Server #123)

See [the speed contract](codex-speed-and-queued-input.md) for per-thread native
service tiers, availability and confirmation. Standard is explicit even when a
VM-wide configuration defaults to Fast. Pi customization, native tool permissions
and other engines' model settings are unaffected. This is unverified source, not
a production release.

### Codex native command Web adaptation (2026-10-20)

The [Codex command contract](codex-native-commands.md) adds an explicit native/Web command inventory alongside the Skill catalog. Native commands are dispatched as operations, never blindly forwarded as text; the contract lists supported routes and unavailable terminal/shared-setting operations.

### Pi Chat provider selection (2026-10-29)

The next maintenance release pins native Pi 1.4.0. The deployment's approved Pi
model list retains `openrouter/meta/muse-spark-1.3-contributor` as the default,
removes `antigravity/gemini-3.8-flash`, and adds:

- `opencode-go/deepseek-v4.1-flash`
- `openrouter/deepseek/deepseek-v4.1-flash`

Use the native `opencode-go` provider, never Zen. Its credential belongs only in
Pi's private `auth.json`, under `opencode-go`; preserve other provider entries.
The Go OpenAI-compatible base URL is
`https://opencode.ai/inference/go/openai/v1` (the native catalog's
`https://opencode.ai/inference/go/v1` is also Go). The generic inference URL is
not a substitute for the Go-specific route. Native Pi supplies the conversation
routing header; do not use one shared session ID across tasks.

The current Host allowlist is shared by Pi Chat and Pi Work; this deployment
therefore updates both. Removing a model from selection does not delete its
OAuth credentials or rewrite persisted conversation models. A conversation on a
removed model must explicitly select an approved replacement before sending.
Existing running turns are not interrupted. Codex and other engines are unchanged.
Catalog verification proves discovery and filtering, not account entitlement,
subscription privacy settings, availability, or successful paid generation.

Source integration, private credential setup, staged release and activation are
separate states. This change is scheduled for the next maintenance restart;
no idle worker may activate it early. Keep the previous release/configuration
for rollback, and verify health and the authenticated catalog after activation.
