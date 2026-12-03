import type {RetryErrorDetails} from '../shared/protocol.js';

export function retryErrorDetails(value:Record<string,unknown>):RetryErrorDetails {
  const attempt = positiveCount(value.attempt);
  const maxAttempts = Math.max(attempt, positiveCount(value.maxAttempts));
  const errorMessage = retryErrorText(value.errorMessage);
  const additionalDetails = retryErrorText(value.additionalDetails);
  return {
    attempt, maxAttempts,
    ...(errorMessage ? {errorMessage} : {}),
    ...(additionalDetails ? {additionalDetails} : {}),
  };
}

function positiveCount(value:unknown):number {
  return typeof value==='number' && Number.isSafeInteger(value) && value>0 ? value : 1;
}

/** Remove credentials from provider errors before forwarding or caching them. */
export function retryErrorText(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const redacted = value
    .replace(/-----BEGIN [^-\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\r\n]*PRIVATE KEY-----|$)/gi, '[REDACTED]')
    .replace(/(https?:\/\/)[^\s/@]+@/gi, '$1[REDACTED]@')
    // Header values can contain multiple credentials, commas and folded lines.
    .replace(/(\b(?:authorization|(?:set-)?cookie)\s*:\s*)[^\r\n]*(?:\r?\n[ \t]+[^\r\n]*)*/gi, '$1[REDACTED]')
    .replace(/\b(Bearer|Basic)\s+[^\s,;]+/gi, '$1 [REDACTED]')
    .replace(/(\b(?:authorization|(?:set-)?cookie|[a-z0-9_-]*(?:api[-_]?key|token|secret|password|credential|private[-_]?key|access[-_]?key)[a-z0-9_-]*)["']?\s*[:=][ \t]*)(?:"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|["'][^\r\n]*|[^\s,;&#]+)/gi,
      (_, label:string, secret:string)=>label+(secret[0]==='"'?'"[REDACTED]"':secret[0]==="'"?"'[REDACTED]'":"[REDACTED]"))
    .replace(/([?&](?:key|token|api_key|access_token|refresh_token|password)=)[^&#\s]+/gi, '$1[REDACTED]')
    .replace(/\b(?:sk-|xai-|ghp_|github_pat_|gta_|oc_sk_)[A-Za-z0-9_-]{12,}/g, '[REDACTED]');
  const limit = 32 * 1024;
  if (Buffer.byteLength(redacted) <= limit) return redacted;
  const suffix = '\n[内容过长，已截断]';
  const bytes = Buffer.from(redacted);
  let end = limit - Buffer.byteLength(suffix);
  while ((bytes[end] & 0xc0) === 0x80) end--;
  return bytes.toString('utf8', 0, end) + suffix;
}
