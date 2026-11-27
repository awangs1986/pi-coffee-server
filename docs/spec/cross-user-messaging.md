# Agent access to a partner's conversations

Two collaborators on one Host can ask their Agent to find the other person's conversation, read its recent dialogue or send an instruction. A request such as “让同事的游戏客户端对话继续构建” uses the partner's conversation title or ID. The Host selects the partner from the source conversation's scope. Users can continue using their ordinary Chat or Work composer.

The Host operator sets `PI_COFFEE_COLLABORATION_SCOPES=default,gitea-2` for the existing awangs legacy route and fengge's numeric route. For two scoped accounts, use their two distinct `gitea-<id>` scope names. An empty setting disables collaboration. Reload the Host with this setting and reopen the native sessions. Web serves the updated interface without the former slash command or destination grant menu.

Pi and Codex publish the `peer_conversation` tool. Other shell-capable Work engines receive the same conversation-scoped CLI through `PI_COFFEE_PEER_CLI`. Chat retains its existing prompt policy. The six actions are:

- `list` accepts a title or ID substring in `query`, and shows up to fifty available conversations.
- `context` takes a target ID and returns recent user and assistant dialogue, with freshness and truncation indicators. Pass the returned olderCursor as cursor to page backward.
- `send` enqueues text. `start` requires an idle target and defaults to a request to continue.
- `stop` stops the identified current turn. Queued instructions stay in the target queue.
- `delivery` checks a previously submitted request by target and request ID.

Send and start require a caller-selected request ID. A retry with the same ID reuses its receipt. An ambiguous outcome is retained for inspection. The receiving Agent sees source attribution. Mutations require a locally initiated active turn. The Host checks the same turn again at admission. A promoted peer message retains its forwarded provenance for the rest of that turn. Reads remain available during a forwarded turn. Each call addresses one target.

The local Agent endpoint verifies a capability minted for the source scope, conversation and binding. Host restart rotates its signing key. A retired native binding requires a fresh native connection to receive a current capability. Ordinary browser endpoints, repositories, attachments and Git credentials retain their existing account scope. The independent Takeover Skill still has its own transcript reconstruction workflow.
