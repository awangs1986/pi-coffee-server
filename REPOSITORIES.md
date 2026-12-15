# Repository map

Start here when choosing source ownership, locating a plugin or updating a dependency.
GitHub main is authoritative; Gitea mirrors the same commits and repository layout.

Source ownership does not imply separate machines. The current Web, primary Host
and native CLIs share one VM and OS account, with separate service units and
user-scoped application data. Start with [current topology](docs/architecture/topology.md)
for deployment and [the topology audit](docs/reviews/topology-freshness-20261026.md)
for dated runtime evidence.

| Change | Source | Mirror | Entry |
| --- | --- | --- | --- |
| Web UI, gateway, Host, Relay, native Pi/Codex/Claude/Cursor/Grok adapters | [pi-coffee-server](https://github.com/awangs1986/pi-coffee-server) | [awangs/pi-coffee-server](http://gitea:3000/awangs/pi-coffee-server) | This repository's AGENTS.md and docs/index.md |
| Built-in Codex Desktop Runner | Server `packages/desktop-runner` (Host bridge + MCP), [device companion](https://github.com/awangs1986/pi-coffee/tree/main/packages/desktop-runner) | Corresponding Server and plugin mirrors | [Contract](docs/spec/desktop-runner.md) |
| Independent cross-engine completion speech | This Server repository, `packages/completion-speech` | Same path in Server mirror | [Package and acceptance guide](docs/development/completion-speech.md), package.json, fixed Skill |
| Pi plugins and releases | [pi-coffee](https://github.com/awangs1986/pi-coffee) | [awangs/pi-coffee](http://gitea:3000/awangs/pi-coffee) | [Canonical package map](https://github.com/awangs1986/pi-coffee/blob/main/REPOSITORIES.md) |
| Harness prompts, Chat/Work, Git, discovery | [packages/harness](https://github.com/awangs1986/pi-coffee/tree/main/packages/harness) | Same path in Pi mirror | README, package.json, CHANGELOG.md |
| LSP tool, diagnostics, CLI and Skill | [packages/lsp](https://github.com/awangs1986/pi-coffee/tree/main/packages/lsp) | Same path in Pi mirror | README, package.json, CHANGELOG.md |
| Manual Handoff and original-evidence recovery | [packages/context-handoff](https://github.com/awangs1986/pi-coffee/tree/main/packages/context-handoff) | Same path in Pi mirror | README, SPEC.md, package.json |

Owner exception (2026-10-05): [MISHU](http://gitea/awangs/pi-coffee-mishu) is an independent fork of `awangs/MISHU`, with its own versioned package. Its Host/Web integration remains here; Harness only supplies the generic registerChatTools hook; MISHU owns its tool implementation. MISHU product specifications and feature issues belong to that repository. Pure role/tool/reply/default policy is consumed through `pi-coffee-mishu/host-policy`; this repository retains authenticated execution, durable state and native/Web integration. See [the MISHU contract](docs/spec/mishu.md) and [ownership map](docs/development/mishu-source-ownership.md).

Each plugin is independently versioned and released. The standalone Harness/LSP/
Handoff repositories are historical; maintain code only in the unified directories.
Official web/subagent plugins remain external upstream packages. Pi customizations
do not alter native Codex or Claude tools or authentication.

## Consumed and deployed versions

Server's `package.json` and `package-lock.json` specify the actual immutable plugin
artifacts. A Pi repository's latest main does not automatically update this Server.
The completed P0–P9 migration removed the historical aggregate. Maintained package roots
are discovered by native Pi; Host starts with --no-extensions plus the selected
explicit roots to avoid executing a second configured/discovered plugin copy.
User/project Skills and context remain native Pi resources. An explicit
PI_COFFEE_EXTENSIONS list replaces the default set; off loads no extensions.
See [candidate evidence](docs/development/pi-099-p0-p9-evidence.md).

Use [the release runbook](docs/deployment/unified-release.md) and recorded deployment
evidence to identify the running service. A source push or package release alone is
not a production deployment. Plugin installation/release/rollback is documented in
[the Pi release guide](https://github.com/awangs1986/pi-coffee/blob/main/docs/releases/README.md).

For the reviewed 2026-10-13 consumer pins, recent source changes and last recorded
activation, see [the weekly spec audit](docs/reviews/spec-freshness-20261013.md).
That dated record supplements the manifest; it never substitutes for a live
release/asset check when deploying.
