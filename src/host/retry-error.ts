/** Remove credentials from provider errors before forwarding or caching them. */
export function retryErrorText(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const redacted = value
    .replace(/(https?:\/\/)[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(/((?:set-)?cookie[\"']?\s*[:=]\s*)(?:\"[^\"]*\"|'[^']*'|[^\r\n]+)/gi, '$1[REDACTED]')
    .replace(/\b(Bearer|Basic)\s+[^\s,;]+/gi, '$1 [REDACTED]')
    .replace(/((?:authorization|cookie|set-cookie|api[-_]?key|access[-_]?token|refresh[-_]?token|password)[\"']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1[REDACTED]')
    .replace(/([?&](?:key|token|api_key|access_token|refresh_token|password)=)[^&#\s]+/gi, '$1[REDACTED]')
    .replace(/\b(?:sk-|xai-|ghp_|github_pat_|gta_|oc_sk_)[A-Za-z0-9_-]{12,}/g, '[REDACTED]');
  return redacted.length > 32768 ? redacted.slice(0, 32768) + '\n[内容过长，已截断]' : redacted;
}
