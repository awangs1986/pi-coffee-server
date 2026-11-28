# Native Google Antigravity CLI

PI Coffee exposes Antigravity as an independent Agent. It uses the official
`agy acp` subprocess over private stdio, with ACP v1. The Host owns scoped
task data and native session bindings. Web authenticates and forwards existing
workbench requests. Antigravity owns its upstream connection, credentials,
tools, permissions and transcripts.

## Task and session behavior

- Host readiness gates both Work and repository-free Chat. Work uses the
  selected repository, branch, Git credentials and ordinary Work guidance.
  Chat has its own directory and receives no Coffee Work or runner guidance.
  Antigravity's own prompts and configuration apply in both cases.
- Each task keeps the durable native ID returned by `session/new`. Explicit
  open restores that ID via `session/load`, including history. A failed load
  retains the binding and never starts a replacement session. A definite
  missing-login rejection before creation can be retried after login. An
  ambiguous creation failure remains guarded against duplicate sessions.
- The workbench displays streaming replies, tool activity, inline user images
  and standard ACP tool permission choices. The user answers the native
  permission request explicitly. Browser refresh keeps the Host run and queue.
  Stop sends `session/cancel` to the bound task. Follow-ups advance through the
  existing Host queue.
- The session's native model and thinking options drive the settings menu after
  opening. The Host persists selections only after the CLI confirms them and
  reapplies still-available selections when reopening. No model IDs are
  hardcoded and catalog access does not impersonate another ACP client.
- The initial integration covers explicit native session reopen. Pre-creation
  model discovery, native steering, ACP elicitation forms, Context Usage,
  manual compaction, rename, Chat reset, Fork, takeover, Web Skill installation,
  passive transcript refresh and native backup/restore are outside this version.
  Antigravity is listed as deferred in backup coverage. ACP does not establish
  detached writer quiescence, so existing writer guards still apply.

## Activation and verification

See [Host activation](../deployment/native-agents.md#antigravity-cli). The
qualified executable version is 1.5.19. Readiness checks executable version,
ACP initialization with session loading and listing, and `session/list` without
creating a session or starting a model turn. It exposes readiness only. Missing
login and unsupported protocol are distinct outcomes.

The official runner probe verified CLI 1.5.19, ACP v1, session loading and
listing, image support and the signed-out response. Deterministic public
HTTP/WebSocket and browser fixtures cover readiness, permission and queue
behavior, Chat creation, settings and native log replay. Production activation
and an authenticated real-model turn require a configured native login and
separate acceptance.

Sources: [Antigravity ACP](https://antigravity.google/docs/ide/extensions/acp),
[ACP Session Config Options](https://agentclientprotocol.com/protocol/v1/session-config-options).
