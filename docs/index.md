- Server 1.38 · [按需启动 Windows 助手与自动选窗](spec/computer-use-core.md) · #204 · Windows 0.3.1 评审版。
- Server 1.37 · [Windows SSHME 与 Work 测试机自动配对](spec/computer-use-core.md) · #204 · 评审版，未上线。
- [下一次部署更新清单](deployment/next-deployment.md) · [Windows 桌面助手安装包四级传输](spec/computer-use-core.md) · SSHME 与 Work 共用，待验收。
- Server 1.22 [optional MISHU installation and default-off execution](spec/mishu.md), [Server #122](https://github.com/awangs1986/pi-coffee-server/issues/122).

- Codex 0.170.0 / GPT-6.2 candidate, [Server #168](https://github.com/awangs1986/pi-coffee-server/issues/168): [native defaults contract](spec/native-agent-engines.md#codex-01700-and-gpt-62-defaults--2026-11-18), [qualification and activation limits](reviews/codex-0170-sol62-20261118.md). Sol 6.2 / medium is the prepared new-task default; existing task settings remain authoritative. Installation is not loaded-Host activation.
- Project introduction: [personal/household collaboration and bilingual usage disclaimer](../README.md#usage-disclaimer). Native Codex integration, scoped Web data and provider-account entitlements are separate boundaries; a shared Host is not an OS privacy sandbox or permission to share a personal subscription.
- Native Codex search configuration repair, Server #166: [contract](spec/native-agent-engines.md#codex-native-search-qualification--2026-11-09-server-166), [upstream cause and native acceptance](reviews/codex-native-search-20261109.md). Missing selected-provider capability restored with a private backup; one ephemeral native search passed. Existing loaded processes need separately authorized activation. Server 1.03 is documentation-only.
- Source candidate 1.02: [Codex generated-image delivery](spec/task-storage.md#native-codex-generated-images-102-2026-11-09), [Server #165](https://github.com/awangs1986/pi-coffee-server/issues/165). Preserve native image results and import only task-owned output for scoped preview/download. [Diagnosis, review and activation limits](reviews/codex-image-delivery-20261109.md).
- Accepted design, not implemented: [complete-history Codex Handoff Fork](spec/handoff-history-reconstruction.md), [Server #164](https://github.com/awangs1986/pi-coffee-server/issues/164). Bounded RAM, qualified preparation context up to 1M tokens, serial coverage and exactly one local compression/retry for definitive input-size failure. [Documentation review](reviews/handoff-history-spec-20261109.md).
- Source candidate 1.00: [bounded large Fork evidence](spec/task-preparation.md#large-fork-evidence-100), [diagnosis and acceptance limits](reviews/fork-large-evidence-20261109.md), [Server #161](https://github.com/awangs1986/pi-coffee-server/issues/161). Complete evidence up to 256 MiB; source verification does not imply activation or a real model Fork.
- Source 0.98: [Codex Work creation survives empty-thread cleanup](spec/task-preparation.md#codex-empty-work-binding-098), [diagnosis and review](reviews/codex-empty-work-20261107.md), [Server #161](https://github.com/awangs1986/pi-coffee-server/issues/161). Preserves existing task identity/files; activation and reported-task reopening remain separate.
- Current recorded activation: Server 0.96 `a6ad4d1`, [authorized `/takeover`](spec/cross-user-reference.md); `/cross-user` is retired. [Source and activation limits](reviews/takeover-authorization-20261106.md).
- Published source 0.97 `ff245ab`: [P0/P1 architecture maintenance](spec/architecture-maintenance.md); [review and verification limits](reviews/architecture-p0-p1-20261106.md). Publication and activation are separate.
- Historical 0.94 activation (`e256440`), retained Fork acceptance gap: [durable task preparation](spec/task-preparation.md), [Server #161](https://github.com/awangs1986/pi-coffee-server/issues/161). Unified creation/Fork lifecycle, recovery and five-stage migration; [candidate review](reviews/task-preparation-20261106.md).
- Earlier recorded activation (2026-11-06): Server 0.84 / `eb34dde`; [release and one live Fork acceptance](spec/conversation-fork.md#activation-and-acceptance-update-2026-11-06). This is distinct from the subsequent 0.94 lifecycle refactor.

- Codex Handoff Fork 0.84 (activated and one live Fork accepted): [sol/medium preparation, retained final settings and phase-specific errors](spec/conversation-fork.md#codex-handoff-fork-preparation-model-084-2026-11-06); [diagnosis and executed checks](reviews/fork-preparation-20261106.md).

- Historical activation (2026-11-05): Server 0.83 / `13e4636`, Web and primary Host in normal operation; [Fork evidence](spec/conversation-fork.md#evidence-and-deployment-status-2026-11-05) and [GitHub email recovery](spec/github-accounts.md#email-repair-evidence-and-activation-2026-11-05). Documentation refresh after that commit is not a new runtime release.

- Fork preparation under ordinary writer custody: [bounded 32 MiB patch and durable failure display](spec/conversation-fork.md#bounded-workspace-copy-under-ordinary-writer-custody-2026-11-05), Server 0.83 / #39.

- Per-conversation GitHub access for Gitea Work: [selection, runtime recreation and isolation](spec/github-accounts.md#github-access-for-a-gitea-work-conversation-2026-10-26).
- Create a private Gitea repository directly in the Work repository picker: [creation flow](spec/gitea-workspaces.md#create-a-gitea-repository-from-the-picker-2026-10-25).
- Empty Gitea/GitHub repository Work creation: [initialization and concurrency contract](spec/gitea-workspaces.md#empty-repository-work-creation-2026-10-25).

- Codex manual-only Handoff compression: [contract](spec/manual-handoff.md#codex-manual-handoff-accepted-2026-10-22), version 0.1.0; native automatic compression is unchanged.
# PI Coffee documentation map

- [Assistant answers and file delivery](spec/answer-rendering.md) covers verified task paths, downloadable complete HTML replies, durable file actions, scoped previews and recovery. [Server PR #177](https://github.com/awangs1986/pi-coffee-server/pull/177) tracks the integration and browser acceptance.

- [Generated-image task interaction](spec/task-storage.md#native-codex-generated-images-102-2026-11-09): in-flight image imports preserve ordinary conversation use and continue to protect exclusive lifecycle changes.

- [Workbench availability, answer deliveries and plugin provenance](spec/workbench-p1.md): the 2026-11-19 P1 follow-up, including stable delivery rows across download-grant renewal.

- Codex persistent Goal controls: [current contract](spec/codex-native-commands.md#persistent-goal-controls-2026-11-08-server-163), [upstream source and acceptance](reviews/codex-goal-controls-20261108.md). Source candidate; CLI upgrade and budget editing remain separate under [Server #163](https://github.com/awangs1986/pi-coffee-server/issues/163).

- Personal backup PB-2.1: [single operator, Pi/Codex and Gitea backup, one administrator recovery key and CLI recovery](spec/task-backup.md). v0.58 source candidate implements owner workflows and passes isolated Pi/Codex/Gitea emergency recovery; cold Pi history auditing includes the current SDK 1.4, and controller lock publication survives initialization crashes. [Current evidence and deployment boundaries](reviews/personal-backup-pb21.md); production activation remains separate. Existing PI Coffee account boundaries remain; emergency recovery covers all enrolled accounts.

- Personal source candidate: [direct Host configuration and one-confirmation CLI recovery](deployment/personal-backup.md). Pi/Codex account collection, independent daily jobs, Gitea login restoration and offline CLI recovery are implemented; exact-source final evidence is recorded on #144–#150 and the delivery PR.

> Historical PB-1 implementation pointers below; current personal requirements are PB-2/PB-2.1.

- Ordinary backup candidate: [source composition](deployment/ordinary-backup-source.md), [fixed-role startup](deployment/ordinary-backup-startup.md), [empty-target recovery](development/restore-destination-authority.md), and [current evidence / remaining acceptance gates](reviews/backup-ordinary-source-20261029.md), and [actual restore/daily-worker paths](reviews/backup-ordinary-restore-20261029.md). Account approval previews include native identities and shared dependency roles. No production service activation is implied.


- Backup ordinary-permission candidate: [integrated components, actual failures and pending lifecycle/startup acceptance](reviews/backup-ordinary-source-20261029.md). Source work remains in draft PR #142.

- Backup accepted trust boundary: [trust Host root, preserve permissions, separate repository readiness from source consistency](reviews/backup-trusted-root-20261029.md). Implementation and final acceptance remain open.

- Historical backup design correction: [preserve native permissions; rejected prerequisite,
  retained requirements and failed canonical evidence](reviews/backup-native-permission-20261028.md).

- Backup retention candidate: [administrator preview, pins and crash reconciliation](deployment/backup-retention.md), Server #139. Source tests do not activate production cleanup.

- Pi/Codex backup candidate: [checkpoint/source-custody contract and remaining gates](spec/task-backup.md), [Server #130](https://github.com/awangs1986/pi-coffee-server/issues/130). [Encrypted repository / offline recovery copy candidate](deployment/task-backup-repository.md); [Managed source authority and independent model authentication](deployment/managed-source-authority.md). Production qualification and integrated scheduling/restore acceptance remain pending.


- Current physical and logical architecture: [one VM, separate Web/Host services, scoped users](architecture/topology.md). [2026-10-26 evidence and remaining cleanup](reviews/topology-freshness-20261026.md).

- Latest scoped spec refresh (2026-10-23): [UI source baseline, evidence and unresolved gaps](reviews/spec-freshness-20261023-ui.md). Candidate v0.53 at `1bc2b27`; documentation-only refresh, not a deployment claim.

- MISHU #7–#15 secretary experience candidate: [source and acceptance record](reviews/mishu-experience-candidate.md), [Host contracts](spec/mishu.md), [independent product authority](spec/mishu-secretary-experience.md), [installed-package/native/Browser acceptance](development/mishu-experience.md). Memory scope filters retain complete-binding capacity counts including tombstones. Pi Chat remains the only secretary source; candidate publication and production activation are separate.

- [Recent-first Codex display reads](spec/recent-native-history.md) and [inline long messages](spec/recent-native-history.md#inline-original-content) · read the original text and Markdown in the conversation without exporting a transcript.

- Bounded optional RAM scratch (16 GiB maximum, allocated on demand) and crash reclamation: [temporary storage](spec/conversation-switching.md#temporary-directories). Builds and durable task data remain on disk; activation requires the dedicated capped mount.

Current topology audit observed Web and primary Host at v0.56 / `1db8ab3` on 2026-10-26.
Historical baseline at the start of the October 17 close-out: v0.27 / `d835f00`.
Web and Host share one VM. Read live `/api/release` and deployment receipts for
actual activation; source VERSION alone is not a running-service claim.
The October 13 audit below is historical. The v0.28 stability work is tracked in
[the six-gap close-out](development/stability-20261017.md), including connection
recovery, same-VM OAuth configuration, Skill retries and recoverable queued input.
Source publication and actual activation remain separate states.

- Compact/Detailed browser delivery is deployed in v0.27: [contract](spec/conversation-delivery.md).
- Same-VM migration and rollback: [runbook/evidence](deployment/same-vm-migration.md).
- Native CLI version qualification: [procedure](deployment/native-cli-qualification.md).

- Native Codex Skill namespaces and Cat Skills installation: [catalog, invocation and reconciliation contract](spec/skill-management.md#codex-skill-namespaces-2026-10-13), [Server #126](https://github.com/awangs1986/pi-coffee-server/issues/126). Keep complete plugin names, search by Skill name, and distinguish installed files from native discovery and deployed Host behavior.

- Complete two-user Gitea workbench: [current product and onboarding contract](spec/multi-user-workbench.md), [Server #125](https://github.com/awangs1986/pi-coffee-server/issues/125). Both accounts must create projects, clone, develop, push and open PRs with their own credentials and Git authors; this corrects #124's incomplete routing-only acceptance.

- Approved shared-Host participant login: [legacy-owner routing and credential boundary](deployment/unified-release.md#shared-host-onboarding-with-a-legacy-owner), [Server #124](https://github.com/awangs1986/pi-coffee-server/issues/124). Explicit route admission retains existing default task data; newly scoped accounts never inherit the default owner's Gitea credential. Production activation is recorded separately.

- Codex speed and post-send queue controls: [current contract](spec/codex-speed-and-queued-input.md), [Server #123](https://github.com/awangs1986/pi-coffee-server/issues/123). Per-conversation Standard/Fast choice and queue-first promotion are in published main. The previously authorized one-turn probe is complete; it is not standing permission for more model calls. Source and activation evidence remain separate.


- Pi-only MISHU secretary: [current contract](spec/mishu.md#pi-only-secretary-boundary-2026-10-12), [Server #122](https://github.com/awangs1986/pi-coffee-server/issues/122). Other engines remain targets; persisted non-Pi source grants are retired without deleting history.

- High-risk batch Agent execution: [owner policy](spec/batch-agent-execution.md). Bulk creation/awakening requires explicit approval of count, models, purpose and concurrency; passive monitoring stays read-only.

- MISHU 旧对话添加修正（2026-10-11）：[当前联系人合同](spec/mishu.md#user-flow)、[诊断和验证](development/mishu-old-contact.md)。72 小时只过滤默认列表；Pi 秘书可按完整 ID 添加旧对话，Host 保留账号、生命周期、原生绑定和最终权限确认。产品入口与说明归独立 MISHU 插件。


- Explicit `/restart`: [contract](spec/service-restart.md), [installation](deployment/service-restart.md), [Server #120](https://github.com/awangs1986/pi-coffee-server/issues/120). Authenticated Web-local maintenance, independent bounded worker and durable scoped receipts; production activation is separate.

- Answered question replay: [protocol](protocol.md#accepted-questions-are-not-replayed--2026-10-11-server-118), [Server #118](https://github.com/awangs1986/pi-coffee-server/issues/118). Native-accepted questions are excluded from reconnect replay, independently of the next model message.
- Native HTML visualization output: [download contract](spec/task-storage.md#native-html-visualization-download--2026-10-11-server-119), [Server #119](https://github.com/awangs1986/pi-coffee-server/issues/119). Valid local visualize markers become task-authorized HTML downloads; ordinary Chat prompts remain unchanged.

- MISHU 产品源码和功能主票：[独立仓库职责与包接口](development/mishu-source-ownership.md)。秘书体验规格与研究已迁回 MISHU，旧链接保留指针。

- [Typing across reload and identity outage](spec/conversation-switching.md#typing-across-a-page-reload-and-temporary-identity-outage), [Server #117](https://github.com/awangs1986/pi-coffee-server/issues/117). Temporary identity outages retry in place. An expired login offers a sign-in link on the current page and preserves the account-scoped text draft.

- Window wake after idle connection loss: [current recovery contract](spec/conversation-switching.md#window-wake-recovery-2026-10-11-server-117), [Server #117](https://github.com/awangs1986/pi-coffee-server/issues/117). Focus/page restoration reattaches the selected conversation without navigation; synthetic timer-throttling evidence does not identify the original production disconnect trigger.

- MISHU manager review repairs: [regressions, integration and merge evidence](development/mishu-manager-repairs.md). Retains historical Codex-source repair evidence; current #122 allows only Pi secretary sources. Target-native capabilities remain independently gated.

- Local file download links: [current delivery contract](spec/task-storage.md#local-file-link-delivery--2026-10-08-server-102), [Server #102](https://github.com/awangs1986/pi-coffee-server/issues/102). Ordinary local files use authorized download; embedded images retain bounded preview.

- Repository-free Codex Chat: [current contract](spec/native-agent-engines.md#repository-free-codex-chat--2026-10-08-server-98), [Server #98](https://github.com/awangs1986/pi-coffee-server/issues/98). Pi remains the default; Codex preserves native model selection, scoped files and upgrade-safe context reset without Work guidance. Source acceptance and production activation are separate.

- Streaming browser responsiveness: [Word discovery contract](spec/task-storage.md#word-document-delivery--2026-10-07-server-94), [diagnosis and regression evidence](reviews/streaming-browser-freeze-20261007.md), [Server #96](https://github.com/awangs1986/pi-coffee-server/issues/96). Dense historical text must not block live replies or browser interaction during file-link discovery.

- MISHU manager source (P1–P9: watch, rules, to-do, overview/events/peek, keyword replies, Host-issued authorization, receipt rotation): [contract](spec/mishu.md#manager-p1p9-2026-10-09-candidate), [implementation, rules.json and deployment](development/mishu-manager.md). Initially required manager.2; the current consumer pins manager.5. Current Pi-only source admission supersedes the older Codex-source path.
- Historical MISHU review correction (2026-10-07): [complete-state stop rollback, tracking status and explicit truncated facts](spec/mishu.md#review-corrections-2026-10-07-source-candidate), [TDD and Browser evidence](development/mishu-review-fixes.md). Later manager consumers integrate these repairs; the dated report alone is not production activation evidence.
- Historical Codex main secretary (superseded by Pi-only #122): [source entry, Host/native boundaries and C01–C12](spec/mishu-codex-secretary.md), [approved Issues #85–#91](development/mishu-codex-tickets.md), [public SPEC #84](https://github.com/awangs1986/pi-coffee-server/issues/84). Historical Codex-source design, now superseded by #122. Ordinary Chat supports Pi and advertised Codex under #98; only Pi Chat may act as secretary.

- Historical MISHU tracking release candidate: [package, review and acceptance record](reviews/mishu-tracking-candidate.md), [44-story matrix](development/mishu-tracking-acceptance-76.md), [Server PR #78](https://github.com/awangs1986/pi-coffee-server/pull/78). Source, immutable artifact, dependency advisory repairs, installed validation and production activation are recorded separately.
- Codex local readiness: [contract](spec/native-agent-engines.md#codex-local-readiness-correction--2026-10-06-server-82), [diagnosis and evidence](reviews/codex-readiness-20261006.md), [Server #82](https://github.com/awangs1986/pi-coffee-server/issues/82). Local configured-login status is distinct from slow account metadata and provider acceptance; source verification is distinct from production activation.
- Pi native model recovery: [contract](spec/conversation-switching.md#pi-process-lifetime-and-native-model-recovery--2026-10-07-server-92), [diagnosis and verification](reviews/pi-model-recovery-20261007.md), [Server #92](https://github.com/awangs1986/pi-coffee-server/issues/92). Host model defaults seed new sessions only; reopening preserves Pi's native choice independently of browser display caches.
- Generated Word delivery: [contract](spec/task-storage.md#word-document-delivery--2026-10-07-server-94), [diagnosis and acceptance](reviews/word-delivery-20261007.md), [Server #94](https://github.com/awangs1986/pi-coffee-server/issues/94). Verified assistant filenames use existing scoped downloads; Word output discovery excludes inputs and does not inject Chat context or repeated cards.

- Developer guardrails and release tools: [workflow and CLI contract](development/verification-and-release.md), [sidebar navigation/reviewer matrix](agents/sidebar.md), [Server #81](https://github.com/awangs1986/pi-coffee-server/issues/81), [acceptance and review](reviews/retro-guardrails-20261006.md). Source checks, publication, staging and activation remain distinct.

- Recent-conversation sidebar order: [current contract](spec/arena-navigation.md#recent-conversation-order-2026-10-06-server-80-supersedes-54), [evidence](reviews/sidebar-activity-20261006.md), [Server #80](https://github.com/awangs1986/pi-coffee-server/issues/80). Dates and order use last conversation activity; this supersedes creation-time ordering.

- Unread completed-task coffee icon: [current read acknowledgement](spec/arena-navigation.md#viewed-completion-acknowledgement--2026-10-08-server-100), [Server #100](https://github.com/awangs1986/pi-coffee-server/issues/100). Supersedes the persistent icon in [Server #79](https://github.com/awangs1986/pi-coffee-server/issues/79); native settlement remains separate from read state and business acceptance.

- Immediate per-Conversation model display: [contract](spec/conversation-switching.md#last-confirmed-model-display-2026-10-06-server-68), [Server #68](https://github.com/awangs1986/pi-coffee-server/issues/68). Cached metadata is display-only; native settings remain authoritative.
- Native runtime upgrade candidate: [Pi 1.0.4 / current-plugin compatibility and Azure migration](deployment/pi-104-upgrade.md), [Server #67](https://github.com/awangs1986/pi-coffee-server/issues/67). PR delivery is separate from merge, immutable plugin releases and production activation.

- Current project terms and boundaries: [CONTEXT.md](../CONTEXT.md); [2026-10-06 freshness audit](reviews/spec-freshness-20261006.md), [Server #66](https://github.com/awangs1986/pi-coffee-server/issues/66). Ordinary Chat is zero-system; five Work engines retain distinct capabilities; MISHU persistent follow-up remains #64.

- MISHU task authorization without repeated confirmation: [contract](spec/mishu.md#bounded-autonomy-and-authorization-continuity-016), [evidence](reviews/mishu-autonomy-20261006.md), [Server #65](https://github.com/awangs1986/pi-coffee-server/issues/65).

- MISHU integrated tracking acceptance: [44 stories and A29–A35](development/mishu-tracking-acceptance-76.md), source candidate #76; immutable installation and production are separate gates.

- MISHU upgrade/history recovery candidate: [current contract](spec/mishu.md#upgrade-and-explicit-historical-note-recovery-76-candidate), Server #76. Versioned private migration, fail-closed diagnostics and explicit note-only recovery; package/production acceptance remains separate.

- MISHU durable tracking design: [Host closure contracts and A29–A35](spec/mishu.md#durable-coordination-loop-contract-2026-10-06-planned), [Server #64](https://github.com/awangs1986/pi-coffee-server/issues/64). The review candidate implements durable event ingestion, trusted notification runs, report commit/recovery and business-operation idempotency; the linked acceptance map separates source evidence from package/release gates. Mutation retry receipts retain their original nested admission snapshot while task queries show current evidence. Explicit Codex final answers are reported with their native turn outcome; commentary remains live progress. Queue-capacity rejection keeps its in-flight claim until the rejection and single-recovery budget are durable, including concurrent task reads.

- MISHU complete-secretary target: [Host resource contracts and staged acceptance](spec/mishu.md#complete-secretary-target-and-implementation-status-2026-10-05), [canonical plugin SPEC](http://gitea/awangs/pi-coffee-mishu/src/commit/8b2b2ca87a3eee8cbe9ef3cf6781f5d57fda3353/docs/coffee-secretary-spec.md). Planned capabilities remain distinct from current-request messaging; the lockfile and deployment evidence identify the consumed and running versions.

- MISHU communication repair and legacy SPEC gaps: [audit](reviews/mishu-spec-gap-20261005.md), [Firstmate source research](research/firstmate-mishu-20261005.md), [Server #59](https://github.com/awangs1986/pi-coffee-server/issues/59).

- MISHU secretary personality restoration: [evidence](reviews/mishu-personality-20261005.md), [Server #59](https://github.com/awangs1986/pi-coffee-server/issues/59).

- Incremental MISHU setup, independently versioned plugin 0.1.3: [contract](spec/mishu.md), [Server #63](https://github.com/awangs1986/pi-coffee-server/issues/63).

- Scrollable MISHU setup and current titles with recent-only selection: [contract](spec/mishu.md), [Server #62](https://github.com/awangs1986/pi-coffee-server/issues/62).
- Selected MISHU Chat identity and current permission state: [repair evidence](reviews/mishu-identity-20261005.md), [Server #59](https://github.com/awangs1986/pi-coffee-server/issues/59).

- In-flight prompts, sidebar running state and queued input on reconnect: [navigation contract](spec/arena-navigation.md#navigation).
- Busy sidebar scrolling: [navigation contract](spec/arena-navigation.md#navigation), [Server #61](https://github.com/awangs1986/pi-coffee-server/issues/61).

Start with [the repository map](../REPOSITORIES.md) before choosing a source directory or upgrading a plugin.

## Current authority

[ADR-0021](adr/0021-pi-only-source-authority.md) assigns Pi-only implementation to [pi-coffee](https://github.com/awangs1986/pi-coffee). This repository retains Host, Web, Relay and native Agent adapters and consumes immutable, independently versioned Pi package artifacts. MISHU remains an explicitly approved independent Gitea plugin repository. Each GitHub main is authoritative for its scope and has an identical Gitea mirror. ADR-0020 still defines the one-owner/shared-Host interpretation and GitHub-first publication; its former Pi-source placement is historical.

## Read by task

- [Agent collaboration between two accounts](spec/cross-user-messaging.md) covers partner discovery, recent dialogue, queued instructions and run control.

- Source reconciliation or release: [comparison and acceptance](reviews/repository-unification-20260927.md), [AGENTS.md](../AGENTS.md), [BACKLOG.md](../BACKLOG.md).
- Product workbench: [Arena navigation](spec/arena-navigation.md), [Context Usage](spec/context-usage.md), [task directories](spec/conversation-workspaces.md), [upgrade-safe task bundles](spec/task-storage.md), [Skills](spec/skill-management.md).
- [Gitea file links in Work](spec/gitea-workspaces.md#resolve-file-links-inside-the-bound-gitea-work-repository) resolve the configured repository address and offer safe checkout paths.
- Existing Gitea repository picker: [contract](spec/gitea-workspaces.md#existing-gitea-repository-selection-2026-09-30), [Server #5](https://github.com/awangs1986/pi-coffee-server/issues/5).
- Code forges: [Gitea workspaces](spec/gitea-workspaces.md) [GitHub projects](adr/0022-github-work-projects.md), and [current per-user GitHub authorization](spec/github-accounts.md), which supersedes shared-token policy.
- Diff panel: [@pierre/diffs renderer, per-file loading and line comments](adr/0023-pierre-diff-renderer.md); layout and behavior in [Arena navigation](spec/arena-navigation.md#diff).
- Agent integration: [native engines](spec/native-agent-engines.md), [native browser](spec/native-agent-browser.md), [one-owner Host boundary](../CONTEXT.md), [historical shared-Host decision](adr/0010-one-shared-user-vm-with-gitea-identity-and-per-user-folders.md), [Cursor/Claude](spec/cursor-claude.md), [Grok](spec/grok-build.md), [Codex adapter](adr/0011-agent-seam-admits-codex-app-server.md).
- Pi-only tools: [Chat/Work prompts](spec/harness-prompt.md), [work tools](spec/work-tools.md), [LSP CLI](spec/lsp-middle-layer.md). Pi customization does not change other native engines' tools.
- Runtime boundaries: [wire protocol](protocol.md), [Host interface](host-interface.md), [invariants tests cite by id](INVARIANTS.md).
- Deployment: [unified release runbook](deployment/unified-release.md). Historical environment-specific evidence remains under `docs/deployment/evidence/`.
- Startup recovery: [emergency mode](deployment/unified-release.md#emergency-startup), optional Pi plugin degradation without changing native accounts or replaying prompts; [Server #41](https://github.com/awangs1986/pi-coffee-server/issues/41).

Issues carry scope, status and acceptance evidence; checked-in code and tests carry implemented behavior. [Server recovery Issue #17](http://gitea:3000/awangs/pi-coffee-server/issues/17) is the current reconciliation entrypoint. Picode/V5 is a frozen reference.

- [Pi 0.87.1 main upgrade](reviews/pi-0.87.1-main-20260927.md): pinned runtime, optional-plugin compatibility and reproducible checks; [Server #18](http://gitea:3000/awangs/pi-coffee-server/issues/18).

- [Pi package consumer integration](development/pi-package-consumer.md): dependency pin, migration evidence and preservation of current Host/Web behavior; [Server #19](http://gitea:3000/awangs/pi-coffee-server/issues/19).

- [Harness ffd23ea deployment](deployment/harness-ffd23ea-20260929.md): standalone plugin rollout on the existing Host; Server #29, with the pre-existing slash-command limitation tracked in #30.

- [Experimental manual Handoff](spec/manual-handoff.md): same-Conversation recovery, independent plugin version, native automatic compaction; GitHub Server #2.

- [Versioned plugin monorepo consumption](development/plugin-monorepo.md): unified Pi source, independent release artifacts and preserved legacy integration pin.

- [Runtime upgrade and plugin composition](development/plugin-monorepo.md#pi-0991-runtime-upgrade-2026-09-29): Pi 0.99.1, independently versioned plugins and Codex CLI 0.159.1; [Server #4](https://github.com/awangs1986/pi-coffee-server/issues/4).

- [Pi 0.99 upgrade plan P0–P10](development/pi-099-upgrade-plan-20260930.md): native-first core/plugin upgrades, RPC completion, child-runtime parity and legacy assembly removal; [impact audit](research/pi-099-upgrade-impact-20260930.md).
- Native Codex Skill completion: [contract](spec/skill-management.md#codex-completion-2026-09-30), [Server #10](https://github.com/awangs1986/pi-coffee-server/issues/10).

- Native context presets, Codex totals/compaction and send-gated attachments: [context contract](spec/context-usage.md#native-context-controls-2026-09-30), [attachment boundary](spec/task-storage.md#attachment-send-boundary-2026-09-30), [Server #11](https://github.com/awangs1986/pi-coffee-server/issues/11).

- Compact transcript file summaries: [contract](spec/arena-navigation.md#compact-transcript-file-summaries-2026-09-30), [Server #12](https://github.com/awangs1986/pi-coffee-server/issues/12).

- Latest-turn edited-file summaries: [contract](spec/arena-navigation.md#compact-transcript-file-summaries-2026-09-30), [Server #13](https://github.com/awangs1986/pi-coffee-server/issues/13).

- Windows test computer with WSL. Work Agents read the runner configuration only when the current request requires remote execution or testing. [Contract](spec/test-runners.md), [Server #14](https://github.com/awangs1986/pi-coffee-server/issues/14), [single-Windows correction #15](https://github.com/awangs1986/pi-coffee-server/issues/15).

- Session environment and consent guidance: [contract](spec/session-environment.md), [Server #16](https://github.com/awangs1986/pi-coffee-server/issues/16).

- [Windows 前台终验](reviews/computer-use-foreground-20261216.md) · Codex 与 Pi 的真实窗口、测试目标、图形采集和操作范围。
- Server 1.36 · [内置 Computer Use](spec/computer-use-core.md) · [#182](https://github.com/awangs1986/pi-coffee-server/issues/182) / #203–#207 · Codex and Pi, Windows companion 0.3.0. Source candidate.
- Computer Use 评审中 · [桌面接管与名称对照](spec/desktop-routing.md#桌面接管与名称对照) · [验收记录](reviews/desktop-admission-20261216.md)
- Server 1.35 · [统一桌面操作与同机核验](spec/desktop-routing.md) · SSHME, test computers, Codex native discovery, Pi and MCP. Windows 0.2.1 source candidate.
- Server 1.34 · [实时感知与游戏测试](spec/desktop-realtime.md) · [#195](https://github.com/awangs1986/pi-coffee-server/issues/195) · [验收与限制](reviews/desktop-realtime-20261216.md). Windows companion 0.2.0, source candidate. No production activation.
- Server 1.33 baseline · [Desktop Runner for Codex](spec/desktop-runner.md) · [setup](../packages/desktop-runner/README.md) · [research](research/desktop-runner-20261215.md). Built-in bridge, Windows companion, native tool readiness and local batch verification. Explicit activation and per-window grants required.
- Browser 1.34 · [旧 Host 兼容范围](spec/desktop-runner.md) · 桌面连接命令以当前 Host 的启用状态为准。

- SSHME assistance on the Web user’s computer: [contract](spec/sshme.md), [Server #17](https://github.com/awangs1986/pi-coffee-server/issues/17).

- Editable pending instructions: [contract](spec/input-queue.md), [Server #18](https://github.com/awangs1986/pi-coffee-server/issues/18).

- Work Pi/Codex takeover: [current contract](spec/agent-takeover.md), [Server #19](https://github.com/awangs1986/pi-coffee-server/issues/19).
- [2026-10-01 specification freshness audit](reviews/spec-freshness-20261001.md): current behavior, corrected stale clauses and historical boundaries.

- Readable first-user title fallback: [navigation contract](spec/arena-navigation.md#first-user-title-fallback-2026-10-01), [Server #20](https://github.com/awangs1986/pi-coffee-server/issues/20).

- Fixed 500K upper context preset: [current contract](spec/context-usage.md#native-context-controls-2026-09-30), [Pi #5](https://github.com/awangs1986/pi-coffee/issues/5), [Server #11](https://github.com/awangs1986/pi-coffee-server/issues/11).

- Fast conversation switching and bounded runtime resources: [contract](spec/conversation-switching.md), [Server #21](https://github.com/awangs1986/pi-coffee-server/issues/21).

- Confirmed, lightweight conversation rename: [contract](spec/arena-navigation.md#confirmed-conversation-rename-2026-10-01), [Server #22](https://github.com/awangs1986/pi-coffee-server/issues/22).

- Confirmed question delivery, minimizing a pending question to read history, and batched history rendering: [protocol](protocol.md#confirmed-dialog-answers-2026-10-01), [Server #23](https://github.com/awangs1986/pi-coffee-server/issues/23).

- Blocking Codex questions and legacy asynchronous-question compatibility: [confirmed question contract](protocol.md#confirmed-dialog-answers-2026-10-01), `scripts/probe-codex-questions.mjs`.

- [Pi 1.0 upgrade and activation](deployment/pi-100-upgrade.md): immutable plugin/source pins, native checks and separate production activation.

- [Pi 1.0.2 consumer upgrade](deployment/pi-102-upgrade.md): official npm plugin selection, account binding feedback and scoped activation.

- Codex model/effort restoration after Host restart: [native lifecycle contract](spec/native-agent-engines.md), [probe and evidence](development/codex-model-restore.md), [Server #30](https://github.com/awangs1986/pi-coffee-server/issues/30).

- [Bounded local watchdog](deployment/watchdog.md): independent Web/Host liveness recovery, durable circuit breaker and maintenance pause; [Server #34](https://github.com/awangs1986/pi-coffee-server/issues/34).

- Per-user GitHub OAuth accounts and task-scoped Git/gh: [contract](spec/github-accounts.md), [Server #36](https://github.com/awangs1986/pi-coffee-server/issues/36).
- GitHub OAuth App provisioning and production acceptance: [activation guide](deployment/github-accounts.md).
- Conversation Fork: [native and Handoff modes](spec/conversation-fork.md), [Server #39](https://github.com/awangs1986/pi-coffee-server/issues/39). Independent task snapshots preserve source conversations and scoped authorization.

- [Historical PR salvage review](reviews/legacy-pr-salvage-20261003.md): current-main recovery and rejection map for five old Gitea PRs; [Server #31](https://github.com/awangs1986/pi-coffee-server/issues/31).

- [Draft thinking selection](spec/native-agent-browser.md#thinking-selection-before-task-creation--2026-10-03): Pi/Codex model-specific choices, medium default and first-prompt acknowledgement; [Server #33](https://github.com/awangs1986/pi-coffee-server/issues/33).

- Local-first conversation synchronization, bounded live rendering and pixel status/welcome animations: [contract](spec/local-first-conversation-sync.md), [durable display-index decision](adr/0024-durable-display-index.md).
- [Prompt admission and retry warnings](spec/local-first-conversation-sync.md#delivery-receipts-and-urgent-controls) distinguish durable Host acceptance, confirmed native Codex admission, and execution.

- [T1–T4 workbench refinements, Server #42](https://github.com/awangs1986/pi-coffee-server/issues/42): responsive conversation actions, compact welcome, sidebar running cat, account-wide testing guidance and explicitly invoked conversation-scoped SSHME.

- Inline image preview/download: [task-storage contract](spec/task-storage.md#inline-conversation-images-2026-10-04), [Server #43](https://github.com/awangs1986/pi-coffee-server/issues/43).

- Review corrections and busy conversation switching: [Server #44](https://github.com/awangs1986/pi-coffee-server/issues/44), [sync contract](spec/local-first-conversation-sync.md#review-corrections-2026-10-04-server-44), [Pi security patch](deployment/unified-release.md#pi-101-security-patch-2026-10-04-server-44).

- Latest history after busy switching: [Server #45](https://github.com/awangs1986/pi-coffee-server/issues/45), [freshness and reader-intent contract](spec/local-first-conversation-sync.md#latest-history-correctness-after-selection-2026-10-04-server-45).

Latest-history selection regression and acceptance: [2026-10-04 evidence](reviews/latest-history-switch-20261004.md).

- Independent conversation routes, history synchronization and execution attachment:
  [contract](spec/conversation-switching.md#independent-navigation-2026-10-04-server-47),
  [Server #47](https://github.com/awangs1986/pi-coffee-server/issues/47).

- [Pi 1.0.2 combined integration review](reviews/pi-102-integration-20261004.md):
  immutable published plugins, current navigation preservation and binding feedback;
  [Server #46](https://github.com/awangs1986/pi-coffee-server/issues/46).

- Create sidebar groups and delete empty groups: [contract](spec/arena-navigation.md#sidebar-group-lifecycle-2026-10-04-server-50), [Server #50](https://github.com/awangs1986/pi-coffee-server/issues/50).

- Existing-conversation composer model label: [composer contract](spec/arena-navigation.md#composer), [Server #51](https://github.com/awangs1986/pi-coffee-server/issues/51).

- Dialogue-first history and folded process details: [contract](spec/arena-navigation.md#dialogue-first-history-2026-10-04-server-53), [Server #53](https://github.com/awangs1986/pi-coffee-server/issues/53).

- Pins and one-click Pi Chat context reset: [contract](spec/arena-navigation.md#pins-and-chat-context-reset-2026-10-04-server-55), [Server #55](https://github.com/awangs1986/pi-coffee-server/issues/55).

- Cursor ACP and Claude Code completion: [contract and native acceptance limits](spec/cursor-claude.md), [Server #56](https://github.com/awangs1986/pi-coffee-server/issues/56).

- Google Antigravity CLI: [native integration and acceptance](spec/antigravity-cli.md).

- Grok Build native ACP integration: [capabilities, login and acceptance](spec/grok-build.md), [Server #57](https://github.com/awangs1986/pi-coffee-server/issues/57).

- [MISHU per-Chat coordination](spec/mishu.md): independent plugin, explicit setup, existing native Agent conversations, candidate publication and acceptance.

- Ordinary Chat zero-system and no automatic runner guidance: [current boundary](spec/session-environment.md#chat-zero-system-boundary--2026-10-05), [Server #60](https://github.com/awangs1986/pi-coffee-server/issues/60). Explicitly enabled MISHU remains independently scoped.

- [Work Agent environment instructions](spec/session-environment.md) include a preference for GPT-6.1 Terra when using subagents.

- Reviewed keepalive and compact UI integration: [connection recovery contract](spec/conversation-switching.md#connection-recovery-2026-10-08), [Server #103](https://github.com/awangs1986/pi-coffee-server/issues/103). Unrestricted Codex defaults and LAN transfer remain unchanged; source integration is separate from service activation.
- [MISHU candidate task briefs](spec/mishu.md#candidate-task-briefs-69-not-a-production-activation): versioned scoped registration, correction and stop; explicit existing Pi observation is described below.

- [MISHU candidate existing Pi observation](spec/mishu.md#candidate-existing-pi-run-observation-70-not-a-production-activation): durable exact-run reply responsibility, passive restart reconciliation and native task-browser inspection; automatic event reports are the #73 candidate below.

- MISHU candidate durable dispatch: [current contract](spec/mishu.md#candidate-durable-dispatch-71-not-a-production-activation); Task Brief/Assignment admission and exact native result correlation. Production activation is separate.

- [MISHU candidate on-demand native reports](spec/mishu.md#candidate-on-demand-native-reports-72-not-a-production-activation): trusted restricted native summary, durable output references and lost-ACK reconciliation; automatic event delivery is the #73 candidate below.

- [MISHU candidate automatic event reports](spec/mishu.md#candidate-automatic-event-reports-73-not-a-production-activation): explicit default-off reminders, durable Outbox, trusted FIFO native report delivery, generation fences and bounded recovery.

- MISHU bounded multi-task reporting source candidate: [limits, fairness and diagnostics](spec/mishu.md#bounded-multi-task-reporting-candidate--server-74-2026-10-06), [Server #74](https://github.com/awangs1986/pi-coffee-server/issues/74). Synthetic HTTP/WS and native Browser evidence is separate from installed-artifact/production acceptance.

- MISHU native observation candidate: [capability matrix](spec/mishu.md#native-observation-capability-slice--server-75-candidate), [bounded fixture/native account and Browser evidence](development/mishu-native-tracking-75.md), [Server #75](https://github.com/awangs1986/pi-coffee-server/issues/75). Online run evidence is distinct from passive recovery and durable dispatch; no production activation claim.

- MISHU unattended startup candidate: [saved-scope recovery and bounds](spec/mishu.md#unattended-scoped-startup-recovery--server-76-candidate), [Server #76](https://github.com/awangs1986/pi-coffee-server/issues/76). Actual main process recovery without Browser/API priming; synthetic default/user and path/capacity acceptance remains distinct from production activation.

- [Codex Luna MISHU source candidate and acceptance](development/mishu-codex-source.md): existing Codex Chat/Work native foreground coordination; explicit Browser setup, per-run grants and revocation. Report isolation/output recovery and automatic reminders remain unavailable; production activation is separate.

- Conversation-scoped unsent attachment drafts: [ownership and send boundary](spec/task-storage.md#conversation-scoped-attachment-drafts-2026-10-09), [Server #104](https://github.com/awangs1986/pi-coffee-server/issues/104). Switching preserves originals within the owning account/task and immediately renders the destination draft.

- 2026-10-09: [Server #105](https://github.com/awangs1986/pi-coffee-server/issues/105)
  adds browser-independent GitHub OAuth renewal for selected-account forge APIs
  and managed native Git/gh. See [account authorization contract](spec/github-accounts.md#automatic-oauth-renewal-2026-10-09-server-105).
  Production activation and real reauthorization evidence remain in the Issue.

- [Formal Web/Host release versions](deployment/versioning.md): owner-defined small
  +0.01 / large +0.10 increments, actual component deployment and source SHA;
  [Server #106](https://github.com/awangs1986/pi-coffee-server/issues/106).

- Native Pi 1.1 / formal v0.12 candidate: [compatibility and release gate](deployment/pi-110-upgrade.md), [Server #67](https://github.com/awangs1986/pi-coffee-server/issues/67). Supersedes the unmerged 1.0.4 candidate; retains current MISHU manager and guarded release flow.

- Shared viewed-completion receipts (2026-10-12): [navigation contract](spec/arena-navigation.md#viewed-completion-acknowledgement--2026-10-08-server-100), [Server #121](https://github.com/awangs1986/pi-coffee-server/issues/121), clarifying #100. Host-owned account receipts replace independent browser-only acknowledgement; native completion stays unchanged.

- v0.24 review fixes: [display-read isolation and request-boundary containment](spec/conversation-delivery.md#display-read-isolation-v024-review-fix). Local source candidate; production activation remains separate.

- Compact mode omits tool failure placeholders as well as tool output; Detailed retains diagnostic evidence. See [delivery contract](spec/conversation-delivery.md).

- Composer model label: [compact reasoning-level suffix](spec/conversation-switching.md#last-confirmed-model-display-2026-10-06-server-68) uses the same per-Conversation confirmed metadata as the model.

- Completed live replies: [Markdown and download-link parity with history](spec/conversation-delivery.md#output-results-and-copyability) consumes both Codex and Pi completion payloads without requiring conversation navigation.

- Bounded identity/handshake recovery after background suspension: [contract](spec/conversation-switching.md#bounded-connection-establishment-2026-10-16-server-117), Server #117.

- Same-VM Web/Host deployment: [migration protocol and staged status](deployment/same-vm-migration.md). Preserves two-user scope and independent services; source must be persistently stopped before target activation.

- Consistent state backups and staged recovery: [operator procedure](deployment/state-backup.md).

- [Codex native command Web adaptation](spec/codex-native-commands.md): explicit dispatch, goals, planning, review and supported/unsupported inventory. [Typed Skill aliases](spec/skill-management.md#typed-codex-skill-aliases) also accept pasted slash syntax.

- MISHU #9 bounded evidence resource: [contract](spec/mishu.md#bounded-evidence-resource-mishu-9).

- MISHU #13 native usage and persistent auxiliary admission: [contract](spec/mishu.md#usage-and-auxiliary-admission-resource-mishu-13).

- MISHU ordinary decisions #10: [answer continuation](spec/mishu.md#secretary-experience-candidate-ordinary-decisions-10) persists a question-bound answer identity and uses the serial native report-only queue; no extra user prompt, new execution grant or native approval reply. Candidate source and Browser acceptance remain separately evidenced.

- [First-message readiness](spec/conversation-workspaces.md#first-message-readiness-2026-10-22) covers slow task preparation across reconnects, recovery of the original draft and model, and opening independently of auxiliary workspace reads.

- 2026-10-22: [GitHub Actions authorization](spec/github-accounts.md#github-actions-workflow-authorization-2026-10-22) requests approved `workflow` scope; existing accounts require one explicit reconnection, retaining user/task bindings.

- 2026-10-22: [Running indicator](spec/arena-navigation.md) uses the owner-supplied 64×64 black running-cat GIF, scaled to 28×28 in the sidebar, with a single-frame reduced-motion source; completion states are retained.

- 2026-10-23 UI candidate: [folder hierarchy, hidden empty groups, confirmed settings and MISHU secondary navigation](spec/arena-navigation.md#confirmed-settings-and-folder-hierarchy-2026-10-23). Source changes are separate from deployment.
- UI candidate acceptance: [2026-10-23 navigation/settings evidence](development/navigation-settings-20261023.md); source verification is not deployment.

- [2026-10-23 UI review and five regression fixes](reviews/ui-settings-20261023.md): edited-field saves, Pi speed isolation, bounded save recovery, takeover draft preservation and late initial catalogs.

- [Pi 1.6.0 / Server 1.09 package and backup compatibility](development/pi-140-upgrade.md#pi-160-and-server-109).
- [Pi 1.4 consumer candidate](development/pi-140-upgrade.md): native package upgrade, xAI OAuth and deferred idle activation.

- [Pi 1.4 and Go/OpenRouter DeepSeek model selection](spec/native-agent-engines.md#pi-chat-provider-selection-2026-10-29): next-maintenance policy, private native credentials and explicit activation boundary.

- [Completion speech and summary-first replies](spec/completion-speech.md): explicit per-task Skill injection, original-turn briefs, browser playback and separate read/delivery receipts; [accepted package boundary](adr/0025-independent-completion-speech.md), [package and acceptance guide](development/completion-speech.md), [interview decisions](design/completion-tts-discussion.md). Foreground delivery is deployed in plugin 0.1.1 / Server 0.69.0; actual device listening remains separate. [Accepted disconnect recovery](spec/completion-speech-recovery.md) adds independent bounded HTTP recovery, 24-hour pending retention and reservation/commit receipts; source candidate Server 0.70 / plugin 0.1.2 / protocol 2 is recorded in [the acceptance review](reviews/completion-speech-recovery.md), tracked by [Server #159](https://github.com/awangs1986/pi-coffee-server/issues/159).

- [Personal backup on current main, v0.81](reviews/backup-current-main-20261104.md): PR #151 integration preserves speech recovery, Pi 1.4 and the MISHU #17 source; production backup setup and current Codex format qualification remain explicit gates.

- [GitHub email privacy repair](spec/github-accounts.md#github-email-privacy-repair--2026-11-05-server-160): automatic bounded GH007 repair during task creation and push, preserving shared history and local recovery references; Server #160.

- Server 1.21: [Codex 0.177.3, Astra 6.3 and persistent reasoning](spec/native-agent-engines.md#codex-01773-and-astra-63--2026-12-12); includes [first-message recovery](spec/conversation-workspaces.md#first-message-readiness-2026-10-22).
