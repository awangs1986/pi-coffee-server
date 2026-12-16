# Recent-first native history

Accepted 2026-10-20. This supersedes complete-history fallback on Browser open
for the production Codex App Server adapter. The production adapter uses the native `excludeTurns` resume option; lightweight
legacy adapters without the display-page interface retain their existing path.
Complete native history remains authoritative for export, Fork,
Handoff, context operations and other consumers explicitly requiring completeness.

## Display contract

- Opening or revisiting Codex uses an already verified bounded index window, or
  reads one native `thread/turns/list` page, descending,
  at most five turns, then projects that window in chronological order. Existing
  thread resume requests exclude turns from their response. Neither operation
  starts a model turn. A failed passive file audit must not trigger an ascending
  traversal of all native history for display.
- Browser receives at most 40 entries and a bounded 64 KiB display page. Entries
  within a native page are paginated too: a turn containing many items must not
  silently lose its earlier entries. Compact/detailed selection is applied before
  display pagination. Empty projected native pages retain the older-page control.
- Earlier history is explicitly loaded through an inline older-records panel.
  It retains one bounded page, supports backward navigation through visited pages
  and does not replace the live latest-message area. Live execution and prompt
  handling continue while the user reads older records. Switching conversations,
  accounts or display modes fences late responses.
- A shortened entry is a preview. The authenticated original is readable inline
  on the current page and earlier pages. Reading never requires a JSON download.
- Display pages prove only their own native window, not a successful audit of the
  entire conversation. They must not replace durable history exports or claim a
  complete native history watermark. Existing verified indexed delivery remains
  available; unverified Codex history uses the bounded display interface.

New Browsers advertise `recentHistory=true` on open. Older clients retain their
compatible history presentation; they are not sent inaccessible partial pages.
The latest native response is bounded separately from complete-history consumers.

Once a recent-native window is admitted, stop Browser index polling for that
conversation and suspend its passive complete-file audits. Keep indexed freshness
unknown instead of claiming a successful complete audit. A client returning to
the non-window path re-enables audits; active execution events remain retained.
An already running audit may finish, but cannot mark the suspended index current.

## Inline original content

Updated 2026-12-16 for [Server #128](https://github.com/awangs1986/pi-coffee-server/issues/128)
and [answer rendering](answer-rendering.md). Keep the 40-item / 64 KiB display
window. The Host may abbreviate an individual record once its serialized form
including metadata exceeds 8 KiB. The preview carries an opaque content token.
The authenticated `recent-content` endpoint continues to return one original
entry in JSON for transport. The Browser displays the content in the message.

- Only user and assistant previews near the viewport are read automatically.
  Serialize reads per view and cap each automatic response at 64 KiB decoded
  bytes, including chunked HTTP responses. Larger responses, tools and notes
  can be read explicitly without an external viewer. Keep the control visible
  without hover. No Observer support also leaves an explicit reading action.
- Render completed assistant messages through 32 KiB of UTF-8 as sanitized
  Markdown. Keep plain user text in bounded nodes. Larger originals keep
  one replaceable 8 KiB text page, with jumps to the beginning and end.
  A reader paging forward from the beginning can read the last portion
  without duplicated text from the preceding page. Streaming, disposable
  previews, the separate display index and tool/diff rendering retain their
  existing bounds. Do not scan the entire transcript to restore one entry.
- Keep the preview and distinguish preview copy until the original is loaded.
  Only the complete user text may enable regeneration or turn upload paths
  into clickable files. Copying the original preserves Markdown.
  Keep verified file links, summary identity, reading position, and the draft.
- Match the account, task, display mode, view, message id, kind, source key
  when present and text prefix. Dropping a view cancels its outstanding reads.
  A newer live revision wins. Missing or expired content must leave the preview
  and a retry or reopen instruction. Reading must not dispatch an Agent command.

## Ownership and resource bounds

The Agent interface exposes an optional display-page read, separate from
getHistory. Host owns filtering, bounded entry slicing, pagination tokens and
individual content reads. Native cursor semantics remain in the adapter. Every read is
scoped to the authenticated user and existing task; archived/removed/rebound tasks
cannot reuse old page tokens. Random opaque tokens are kept in memory and bound
to the originating HostSession, mode and native binding generation. A Host restart
or expired token asks the user to reopen/reload; it never starts a replacement task
or replays a prompt.

Retain at most 64 MiB of projected display data per process with an LRU/TTL bound
of ten minutes for tokens; expired storage is reclaimed on access or within the
next sixty-second collector tick. Retained page/token count is bounded as well. Eviction must release
original text and tokens together. Never start background conversations to prewarm
this cache. Identical concurrent reads share one in-flight operation. Errors and
expired cursors are surfaced; no fallback to a complete native scan is permitted.
Native RPC decoding still materializes one native page; its cost is distinct from
the bounded retained cache and Browser payload. A large single turn can therefore
still be costly. Prior Handoff prefixes are loaded only when requested; their
existing local JSON decoder can materialize the prefix for that explicit read,
but display reads do not memoize the entire prefix. Oversized results fail explicitly rather than weakening budgets.

## Acceptance

Public HTTP/WS tests must show an unverified Codex open requesting only the recent
native page (no ascending scan or complete export), older-page traversal without
loss/duplication, compact/detailed separation, cross-task token rejection,
expiration/rebinding behavior and oversized-entry recovery. Existing complete
history consumers must retain their complete read semantics. Browser tests cover
bounded older-page display, live latest messages, delayed response fencing and
no prompt/abort caused by browsing.

The investigated task reproduced ~104 MB / 21 seconds for four complete-history
pages versus ~950 KB / 435 ms for the most recent five turns. These are diagnostic
measurements, not a universal latency guarantee. No user transcript belongs in
fixtures, commits or Issues; use synthetic large histories and new native item
formats. Source, published version and production activation remain separate.
