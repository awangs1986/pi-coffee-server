import { createHash } from 'node:crypto';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { durableFile } from './restore-files.js';
import { parseRelayAddress, relayPermissions, type RelayPermission } from '../shared/conversation-relay.js';
import type { Conversation } from './workspaces.js';

interface Grant {
  source: string;
  generation: string;
  permissions: RelayPermission[];
}

interface Receipt {
  digest: string;
  at: number;
  queued: boolean;
}

interface RelayState {
  grant?: Grant;
  receipts: Record<string, Receipt>;
}

export class RelayError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export const relayDenied = () => new RelayError(403, '目标对话未授权或不可用');
const hour = 60 * 60 * 1000;
const day = 24 * hour;

export function relayGeneration(task: Conversation): string {
  return JSON.stringify([task.createdAt, task.recoveryReceipt?.operationId, task.contextReset?.id, task.engine, task.takeover?.id]);
}

export function relayReady(task: Conversation | undefined): task is Conversation {
  return !!task && !task.archived && !task.workspaceRemoved && !task.cleanupStarted &&
    !task.quiesced && (!task.creationState || task.creationState === 'ready') &&
    (!task.fork || task.fork.status === 'completed') && task.forking?.status !== 'preparing' &&
    task.takeover?.status !== 'preparing';
}

export class ConversationRelayStore {
  private readonly path: string;
  constructor(root: string, id: string) {
    const filename = createHash('sha256').update(id).digest('hex') + '.json';
    this.path = join(root, '.coffee', 'conversation-relay', filename);
  }

  async read(): Promise<RelayState> {
    try {
      if ((await stat(this.path)).size > 128 * 1024) throw Error('Relay state exceeds limit');
      const state: RelayState = JSON.parse(await readFile(this.path, 'utf8'));
      if (!state || !state.receipts || typeof state.receipts !== 'object' || Array.isArray(state.receipts) ||
          state.grant && (!parseRelayAddress(state.grant.source) || typeof state.grant.generation !== 'string' || !relayPermissions(state.grant.permissions))) {
        throw Error('Invalid relay state');
      }
      return state;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { receipts: {} };
      throw error;
    }
  }

  async write(state: RelayState): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 });
    await durableFile(this.path, JSON.stringify(state));
  }

  /** Caller holds the destination lifecycle lease across receipt and queue writes. */
  async deliver(state: RelayState, source: string, requestId: string, text: string, enqueue: () => Promise<void>) {
    const key = createHash('sha256').update(JSON.stringify([source, requestId])).digest('hex');
    const digest = createHash('sha256').update(text).digest('hex');
    const existing = state.receipts[key];
    if (existing) {
      if (!existing.queued || existing.digest !== digest) throw new RelayError(409, '上次投递结果未确认或内容已变化，请先核对目标队列');
      return { queued: true };
    }
    const now = Date.now();
    const recent = Object.entries(state.receipts).filter(([, receipt]) => receipt.at > now - day);
    if (recent.length >= 96 || recent.filter(([, receipt]) => receipt.at > now - hour).length >= 12) {
      throw new RelayError(429, '此对话接收消息过于频繁，请稍后再试');
    }
    const receipt: Receipt = { digest, at: now, queued: false };
    state.receipts = Object.fromEntries([...recent, [key, receipt]]);
    await this.write(state);
    try {
      await enqueue();
      receipt.queued = true;
      await this.write(state);
    } catch {
      throw new RelayError(409, '投递未确认，请先核对目标队列');
    }
    return { queued: true };
  }
}

/** Only finished dialogue from the bounded recent page crosses accounts. */
export function relayContext(page: {
  olderCursor?: unknown;
  entries: { kind: string; text?: unknown; status?: string; contentTruncated?: boolean }[];
}) {
  const dialogue = page.entries.filter(entry => (entry.kind === 'user' ||
    entry.kind === 'assistant' && (!entry.status || entry.status === 'completed')) && typeof entry.text === 'string');
  let remaining = 12_000;
  let truncated = Boolean(page.olderCursor) || dialogue.length > 16;
  const entries = [];
  for (const entry of dialogue.slice(-16).reverse()) {
    if (remaining <= 0) { truncated = true; break; }
    const original = entry.text as string;
    const text = original.slice(-Math.min(remaining, 3000)).replace(/^[\uDC00-\uDFFF]/, '');
    truncated ||= Boolean(entry.contentTruncated) || original.length !== text.length;
    remaining -= text.length;
    entries.unshift({ kind:entry.kind, text });
  }
  return { entries, truncated };
}
