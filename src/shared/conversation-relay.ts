export const RELAY_PATH = '/api/conversation-relay';
export const RELAY_TEXT_BYTES = 16 * 1024;
export const RELAY_BODY_BYTES = 110 * 1024;
export const RELAY_REQUEST_PREFIX = 'conversation-relay-';

const taskId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

export interface RelayAddress {
  accountId: string;
  conversationId: string;
}

export function relayAccountId(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9][0-9]{0,15}$/.test(value) && Number.isSafeInteger(Number(value));
}

export function parseRelayAddress(input: unknown): RelayAddress | undefined {
  if (typeof input !== 'string') return;
  const [accountId, conversationId, extra] = input.split('/');
  if (!relayAccountId(accountId) || !taskId.test(conversationId ?? '') || extra !== undefined) return;
  return { accountId, conversationId };
}

export function relayAddress(value: RelayAddress): string {
  return value.accountId + '/' + value.conversationId;
}

const permissions = ['send', 'stop', 'context'] as const;
export type RelayPermission = typeof permissions[number];

export function relayPermissions(input: unknown): input is RelayPermission[] {
  return Array.isArray(input) && input.length > 0 && input.length <= permissions.length &&
    new Set(input).size === input.length && input.every(value => permissions.includes(value));
}

export type RelayInput = { conversationId: string } & (
  { action: 'status' | 'revoke'; peer?: never } |
  { action: 'allow'; peer: RelayAddress; permissions: RelayPermission[] } |
  { action: 'stop' | 'context'; peer: RelayAddress } |
  { action: 'send' | 'start'; peer: RelayAddress; requestId: string; text: string }
);

export function parseRelayInput(input: unknown): RelayInput | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return;
  const value = input as Record<string, unknown>;
  if (typeof value.conversationId !== 'string' || !taskId.test(value.conversationId)) return;
  const { action, conversationId } = value;
  const keys = Object.keys(value).sort().join(',');
  if ((action === 'status' || action === 'revoke') && keys === 'action,conversationId') return { action, conversationId };
  const peer = parseRelayAddress(value.peer);
  if (!peer) return;
  if (action === 'allow' && keys === 'action,conversationId,peer,permissions' && relayPermissions(value.permissions)) {
    return { action, conversationId, peer, permissions: value.permissions };
  }
  if ((action === 'stop' || action === 'context') && keys === 'action,conversationId,peer') return { action, conversationId, peer };
  if ((action !== 'send' && action !== 'start') || keys !== 'action,conversationId,peer,requestId,text') return;
  if (typeof value.requestId !== 'string' || !uuid.test(value.requestId) || typeof value.text !== 'string' ||
      !value.text.trim() || Buffer.byteLength(value.text) > RELAY_TEXT_BYTES) return;
  return { action, conversationId, peer, requestId: value.requestId, text: value.text };
}
