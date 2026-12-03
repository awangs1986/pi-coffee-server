import {expect,it} from 'vitest';
import {retryErrorText} from '../src/host/retry-error.js';

it('retains diagnostic text while redacting authentication values',()=>{
 const input='HTTP 503\nAuthorization: Bearer secret-value\n{"api_key":"secret-key"}\nhttps://host.test/path?token=private-value&code=503\nCookie: session=private; other=private2';
 const result=retryErrorText(input)!;
 expect(result).toContain('HTTP 503');
 expect(result).toContain('code=503');
 for(const secret of ['secret-value','secret-key','private-value','session=private','private2'])expect(result).not.toContain(secret);
});

it('omits malformed credential blocks while retaining diagnostic lines',()=>{
  const result=retryErrorText('HTTP 503\nAuthorization: Digest username="fixture", response="fixture-proof"\n{"client_secret":"fixture-incomplete\nRetry later')!;
  expect(result).toContain('HTTP 503');
  expect(result).toContain('Retry later');
  expect(result).not.toMatch(/fixture-proof|fixture-incomplete/);
});
