# Verification, publication and release tools

Current contract: [Server #81](https://github.com/awangs1986/pi-coffee-server/issues/81).
[REPOSITORIES.md](../../REPOSITORIES.md) selects source ownership. Source publication,
Browser activation and backend activation are separate outcomes.

## Verification workflow

1. Run the affected public-seam tests. Sidebar and tooling shortcuts are in
   `package.json`; use the navigation matrix below rather than guessing filenames.
2. Review the complete diff, including source/spec consistency and security where
   relevant. Resolve findings before the final broad check.
3. Record the successful review, then run the final repository plan:

   ```bash
   node scripts/review-receipt.mjs --verdict passed --evidence /private/review.md
   npm run check:release
   ```

   The review command records an explicit verdict and evidence hash. It does not
   conduct a review. The final gate checks the reviewed source fingerprint and binds its result to the
   exact review receipt. A check performed before that review cannot authorize publication.
4. Publish the checked commit, then independently verify a fresh clone of that
   exact published SHA. Keep the existing fresh-clone acceptance requirement.
5. Stage the verified release and activate only its compatible Browser assets.
   Host/Web service replacement remains an explicit maintenance operation.

### PI Coffee 1.17 release scope

The owner paused MISHU deployment and dedicated MISHU verification for Server
1.17. The release plan records `check-without-mishu` and skips the dedicated
`test/**/*mishu*.test.ts` cases in both the publication and fresh-clone checks.
The WSL release plan uses one worker and allows up to two Vitest retries for
transient fixture failures. Every included test must pass an attempt. The
ordinary `npm run check` retains all tests. Server 1.17 keeps the deployed
MISHU package pin and Host coordinator unchanged. Restore the complete release
plan when MISHU deployment resumes.


`npm run check` runs mechanical JS lint, the production build, Vitest, then the
no-model Chromium probes listed by `node scripts/check-browser.mjs --list`:
model display, completion icons, sidebar activity/scrolling, streaming responsiveness,
Codex Chat, attachment delivery/drafts, connection heartbeat, window wake recovery answered-question reload behavior and explicit maintenance restart.
A failed command stops later commands. Install the pinned
Playwright browser with `npx playwright install chromium`, or set
`BROWSER_EXECUTABLE` to the matching installed browser.

`npm run verify -- --reuse` runs the same plan and writes a private receipt under
`.coffee-verification/`. Reuse requires the same commit, source content, plan, Node
version, successful steps, compiled artifact hashes and dependency closure hashes
(including executable modes and internal relative symlinks). Changes invalidate it.
Receipts contain hashes and command labels, not environment values or command
arguments. Verification plans are trusted local executable configuration; never
accept a plan uploaded by a Web user. Alternative targeted plans use
`node scripts/verify.mjs --plan /private/targeted.json --receipt /private/targeted-receipt.json`.
A targeted receipt does not replace the canonical final publication plan.

Each admitted attempt first replaces the current receipt with `running` and its
own source/process identity, timestamps, active step and completed steps. The
previous receipt is retained as `receipt.json.previous.json`. A handled stop
records `interrupted`; failed commands record `failed`. Inspect a long check with:

```bash
node scripts/verify.mjs --status --receipt .coffee-verification/receipt.json
```

On Linux, status checks the PID, process birth and boot identity. A vanished
process makes an abandoned running receipt `interrupted`; unobservable evidence
stays `unknown`. This is observation, not automatic retry or permission to publish.
Run maintenance checks under an independently managed process when they must
survive a Web/Host restart. A preserved old pass cannot replace the current result.

### Low-risk documentation and style releases

Owner-approved on 2026-11-06. The default complete plan remains required for
runtime, Browser JavaScript, authentication, dependencies, scripts, task data and
unknown paths. `--risk low` admits only a clean committed diff against an exact
ancestor: Markdown under `docs/`, README variants, BACKLOG/CONTEXT, top-level
`public/*.css`, VERSION, and version-only package metadata. AGENTS and executable
or dependency changes are excluded. Every admitted diff runs lint, build and the
documentation contract; CSS also runs the no-model Chromium probes.

```bash
node scripts/verify.mjs --risk low --base <fetched-main-SHA> \
  --require-review .coffee-verification/review.json
```

Custom `--plan` cannot be combined with low risk. Publication requires the same
base as its expected remote main and revalidates the changed paths and approved
plan. Staging revalidates that evidence. Arbitrary targeted checks still do not
approve a release. `npm run check` remains the complete plan for this 0.97 runtime
refactor. See [the maintenance contract](../spec/architecture-maintenance.md).

Backup/native isolation fixtures require a short, private **disk-backed** check
root (for example `PI_COFFEE_CHECK_TMP_ROOT=/home/awang/tmp/ck`). Their managed
source grants deliberately reject `/run`, and Linux Unix sockets have a short
pathname limit; long nested checkout/check roots can fail before a fixture starts.
This does not change the capped memory storage used for production native scratch.
Use `umask 077` (or systemd `UMask=0077`) for the verification worker before
building. Ordinary-backup startup intentionally rejects group-writable runtime
artifacts; a worker inheriting UMask 0002 can fail that guard independently of
source correctness. Do not relax the guard or change live service permissions.
Use a neutral PATH containing the pinned Node directory and system tools, rather
than a live account-scoped Git wrapper: those wrappers intentionally change HOME
and credentials, which is unrelated to synthetic fixture environment assertions.

Fresh-clone verification:

```bash
npm run verify:fresh -- --commit <published-40-character-SHA>
```

The helper clones the exact public GitHub commit into private disk-backed storage,
runs `npm ci` and the canonical plan, emits a receipt and removes only its own
clone. Supply `--stage-config /private/browser-release.json` to stage its checked
artifacts before cleanup; `--role host` or `--role web` stages a backend candidate
without activating it. It does not use VM-wide Git credentials or native provider accounts. Local
fixture mode exists only for isolated test forges. Never use fixture mode for a
network destination or a production release claim.

For an approved low-risk release, add `--risk low --base <same-base-SHA>` to
`verify:fresh`. The fresh clone repeats that plan with a private `0077` umask;
the default repeats the complete plan. Receipt or dependency reuse does not
replace fresh-clone acceptance.

## Read-only release reconciliation

Use this before diagnosing a reported version mismatch or reporting activation:

```bash
node scripts/release-audit.mjs --repo . --config /private/release-audit.json \
  --verification .coffee-verification/receipt.json
```

The private configuration names `webUnit`, `hostUnit` and `userUnit` (a boolean).
The report compares the clean source, both remote main refs, the actual Linux
process working directories and installed manifests, the frontend manifest, and
the current verification attempt. Loaded systemd configuration alone does not
prove which release is running. Missing or mismatched versions/commits, an inactive
process, or interrupted/unknown verification cannot report `aligned: true`.
Output omits process paths and credentials. This is explicitly
`identity-observation-only`: it grants no publication/activation authority and
does not replace `/api/release`, health, served-asset or user-flow probes.

## Automatic guardrails

Install the checkout-local hook with `npm run hooks:install`. The pre-push hook
runs verification, reusing only a valid receipt. No global Git config is changed.
The publication CLI additionally requires current verification and review receipts;
API publication must use the same final evidence and expected-ref lease.

`.github/workflows/check.yml` runs on main pushes and same-repository PRs, with
read-only workflow permissions and credentials removed from checkout. It requires
a disposable LAN runner labelled `pi-coffee-ci` because the lockfile contains
immutable Gitea artifact URLs. A GitHub-hosted runner cannot resolve that private
LAN hostname. Use a dedicated CI environment with Node 22.19+, Chromium system
libraries and no production task directories, provider profiles or account stores.
Fork PRs need maintainer review before execution on that runner. Runner registration
and GitHub's required-check branch protection are operator configuration; a YAML
file alone does not register a runner or protect main. Check the repository's
Actions page for an actual successful job before claiming CI activation.

New Web OAuth grants request `repo read:user workflow offline_access` after the
owner's 2026-10-22 approval. Existing grants need explicit reconnection to gain
`workflow`; token refresh does not expand them. Each grant remains scoped to its
Gitea owner and selected GitHub identity; VM-wide gh login is not restored.

## Account-scoped batch publication

Commit all source first. Use the selected Coffee account store; credentials remain
outside the repository. The helper uses one native Git pack, preserving UTF-8 names,
Unicode text and binary bytes without serializing each file into tool-call JSON.

```bash
node scripts/publish.mjs --repo . --remote origin --branch main \
  --expected <fetched-main-SHA> \
  --accounts-root /private/current-user/github-accounts \
  --account <connected-account-id> \
  --verification .coffee-verification/receipt.json \
  --review .coffee-verification/review.json
```

The selected account must exist; missing/revoked authorization never falls back to
another account, global gh login, .netrc, SSH agent or global credential helpers.
GitHub requires an HTTPS remote, with legacy local headers/credential overrides
and URL rewrites rejected. Source, review, artifacts, Node version and the canonical plan must
match; the final verification must name that exact accepted review. The expected remote SHA is checked before a push and enforced by a native
lease. The apparent `--force-with-lease` Git flag is used only after proving the
expected commit is an ancestor of the checked HEAD; non-fast-forward history is
never admitted. Source identity and the remote SHA are verified again. An ambiguous
network result requires inspecting the remote; do not blindly replay publication.
Mirror the identical GitHub commit to Gitea using the configured scoped forge
transport, preserving normal ancestry. Global gh authentication remains disabled.

## Staging and Browser activation

Store per-machine configuration outside source:

```json
{
  "releaseRoot": "/opt/pi-coffee-browser-releases",
  "activePublic": "/opt/current-server-release/dist/public",
  "stateDir": "/var/lib/pi-coffee/browser-rollouts",
  "healthUrl": "http://127.0.0.1:3000/healthz",
  "assetBaseUrl": "http://127.0.0.1:3000/",
  "backendCommit": "unknown",
  "hostCommit": "unknown",
  "unit": "pi-coffee-web.service",
  "expectedAssets": {"app.js": "<current-64-character-SHA256>"}
}
```

The Server [formal version policy](../deployment/versioning.md) defines the
release number and guarded increments. VERSION and npm metadata must agree.
Stage records this number; `/api/release` reports `webVersion`, `hostVersion`
and `frontendVersion` independently alongside the existing commit fields.
For Browser-only activation, optional `backendVersion` and `hostVersion` in the
operator configuration must come from actual running-service evidence.

Supply verified backend/Host identities where available; unknown stays unknown.
Observe baseline hashes immediately before activation. A changed baseline refuses
an overwrite. Paths are per-machine operator configuration, never browser input.

```bash
node scripts/release.mjs stage --source /path/to/fresh-checked-clone \
  --commit <published-SHA> --verification /private/fresh-receipt.json \
  --config /private/browser-release.json
node scripts/release.mjs status --config /private/browser-release.json
node scripts/release.mjs activate-browser --commit <published-SHA> \
  --config /private/browser-release.json
```

Staging is immutable and does not change active files. It validates source and
post-check artifact hashes and the canonical plan/Node version. Browser activation
locks before its initial baseline and health probes, rechecks the baseline immediately
before replacement, backs up replaced files, publishes dependencies before entrypoints,
checks HTTP-served byte hashes and verifies unchanged service identity. A failed
probe restores backed-up entry assets. Backups and operation evidence are retained;
new inert support files are retained rather than deleting user/older assets.
No command restarts a service. `status` separates active and staged identities.

`stage --role host` or `--role web` also copies the checked runtime/dependencies
into an immutable candidate. Dependency bytes, executable modes and contained
relative symlink targets are checked before and after copying; existing candidates
are also checked for mutation. Service activation is deliberately separate: inspect
all task/queue/workspace activity, obtain the approved maintenance window, pause
the watchdog and follow [the unified runbook](../deployment/unified-release.md).
Do not mistake a staged candidate or a healthy old process for a deployed backend.

`GET /api/release` reports only whitelisted frontend/Web/Host commit identities
through the existing authenticated forwarding path. `release-manifest.json` is
public commit metadata; credentials and filesystem paths are never included.
Legacy releases without recorded identity report `unknown`. These HTTP changes
require the new backend; a compatible Browser-only rollout cannot activate them.


## Selected WSL CI environment (2026-10-06)

The owner selected the configured Windows test computer's Ubuntu WSL environment,
not the production VM. Runner `coffee-wsl-fengge` has the `pi-coffee-ci` label and
uses `/home/ubuntu/pi-coffee-ci`. The complete listener and its children run in a
rootless mount/PID/user namespace. Only its private runner/work/home directories,
read-only system binaries and necessary DNS/CA files are exposed. The launcher
and bootstrap directory are read-only; only runner/work and synthetic home are
writable, preventing a job from replacing the next unsandboxed startup program. Windows drives,
native Pi/Codex profiles, VM credentials and production workspaces are omitted.
Python 3 and Chromium libraries are extracted into this CI directory rather than changing
system security policy. Outbound requests use the existing router proxy; LAN
Gitea bypasses it. No firewall, sudo policy or global Git login is modified.

Runner registration uses a short-lived repository registration token through
`ACTIONS_RUNNER_INPUT_TOKEN`; registration inputs are deleted after use. This
is separate from the owner's Coffee OAuth token, which stays on the VM and is
never copied to CI. Check runner online status and an actual Actions conclusion.
Windows/WSL shutdown necessarily takes this runner offline. Main is not protected
by a required-check branch rule unless the owner enables that separate setting.


CI uses one test worker rather than the VM default of four: native fixtures own
additional subprocesses, and the WSL first cold run exposed timeout contention.
Do not weaken assertions or skip failing files to make CI pass. Session-list tests
consume broadcasts until the required conversation state arrives; an older queued
broadcast is not a correlated response to a later list request. Startup runs through
a Windows logon task with a limited interactive principal and at most three retries;
it does not change execution policy or require saved Windows credentials.
