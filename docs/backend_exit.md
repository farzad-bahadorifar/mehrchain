# Backend exit and rollback checklist

Use this for [T81](roadmap/tasks/T81.md) in March 2027 on **two isolated
backends and a separate Pages project**. Keep one public API path for the
web app, PWA and installed Android clients. The current reference topology
is [Pages to Deplexo to Neon](production_deployment.md). A production switch
needs a separate change, window and explicit owner authorization.

## Before booking the window

- [ ] The account owner checks the Deplexo plan, billing/credit expiry,
  notices and current terms for the affected service. Confirm exact UTC
  cutoff, scope (compute, address, data retention), grace, renewal and export
  rights with support in writing. Record date, source, outcome and next check
  without account details. May 2027 is an estimate. Recheck monthly and before
  rehearsal. If uncertain, keep March reserved and escalate. Move earlier if
  access could end sooner. Obtain approved overlap or defer the switch.
- [ ] After [T80](roadmap/tasks/T80.md) passes, nominate an operator and
  independent verifier. Book March with time for rollback and a second run.
  Agree maximum outage, acceptable data loss and a rollback deadline inside
  the overlap. Reserve measured rollback time plus a safety margin. Without
  a measurement run a timed isolated rollback first.
- [ ] Confirm clean isolated builds and hosts, MFA, scoped repository and
  provider access, trusted TLS, secret storage and tested offline backup.
  Require a durable HTTPS origin, valid certificate, supported port mapping,
  Neon TLS egress, sufficient connection and memory budgets, logs with
  credentials redacted, restart controls and no surprise sleep or expiry.
  Test access from the operator network. If provisioning, billing approval
  or capacity fails, keep the incumbent and qualify another host.
- [ ] Freeze auto-deploys for the rehearsal pair. Save the old image digest,
  source SHA, Pages deployment and Functions bundle, binding version references,
  database identity and migration inventory privately. Verify restart access.
  A service name containing stage does not prove isolation. Independently
  compare targets with the approved inventory before connecting. Stop on doubt.

## Build and configure

1. From a clean reviewed checkout inspect the root [Dockerfile](../Dockerfile),
   lockfile, npm configuration and [.dockerignore](../.dockerignore). Exclude
   credentials and dumps. Run from the repository root in a trusted builder.

   ```sh
   docker build --build-arg NF_GIT_SHA="$(git rev-parse HEAD)" -t "mehrchain-backend:$(git rev-parse HEAD)" .
   ```

   Record the commit, build record and immutable image digest. Promote the
   verified artifact. A rebuild can change the base image. The builder generates
   Prisma Client and compiles NestJS. Runtime starts as node on port 3000 by
   default. Route the platform port accordingly and check for restarts or OOM.
2. Inject settings through the appropriate environment store. Record names only.

   | Boundary | Names | Verification and fallback |
   | --- | --- | --- |
   | Backend runtime | `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `BACKEND_PROXY_SECRET`, optional `PORT` | Use one disposable database and one strong stage signing key across the rehearsal pair. Reject missing or public fallback keys. Preserve the authorized signing key and database within a real environment or stop for a separate rotation plan. |
   | Pages Functions | `BACKEND_ORIGIN`, `BACKEND_PROXY_SECRET` | Use a bare HTTPS origin and matching encrypted proof for each pair. Generate 32 random bytes encoded as lowercase hex. Never copy production secrets to preview. Recover the previous pair together. |
   | Client build | `GOOGLE_CLIENT_ID` | Preserve authorized origins and Android certificate bindings. Arrange a permitted test client or mark Google unverified and hold promotion. |
   | Mail | `RESEND_API_KEY`, `MAIL_FROM` | Keep delivery disabled in rehearsal. [D-002](roadmap/context.md#d-002) independently requires controlled DNS, verified domain and sender, configuration and public inbox proof. Keep email unavailable until accepted. |

## Schema gate before starting a writer

- [ ] Compare the reviewed release chain with migration history and actual
  constraints on the isolated target. A host-only move with matching schema
  needs no migration. Startup checks readiness. It does not migrate.
- [ ] For a required change, prove a recovery point and compatibility of
  **both** images with the resulting schema on a disposable copy. Follow the
  [release procedure](database_migration_procedure.md) from the reviewed
  checkout with a single authorized migration runner. Inspect
  `node scripts/release-migrate.cjs status`, explain every pending entry,
  then run `node scripts/release-migrate.cjs deploy` only for reviewed pending
  work. Never resolve a baseline on an empty target. Recheck status, drift,
  constraints, counts and repeat deploy as a no-op in isolation.
- [ ] Failed history, unexplained drift, incompatible old code or a partial
  run blocks switching. Preserve evidence and reconcile with the database
  owner before retry. Never reset, force a schema push or reverse SQL blindly.

## March switch and acceptance

1. Seed synthetic accounts only. Run the matrix below on the old stage route.
   Retain an authenticated session. Start the clock, gate writes, drain
   in-flight work and stop the old worker before starting the replacement
   against the same stage database. Lifecycle reconciliation can run on
   access and hourly. Never leave two schedulers active.
2. Verify the candidate directly, then redeploy test Pages with Functions
   and the candidate binding pair. Keep the client URL fixed. Repeat the
   matrix through Pages, roll back even after success and repeat again.
   Use an isolated phone build and a browser. Never aim a test at live Pages.

   | Probe | Required result |
   | --- | --- |
   | Fresh direct and Pages GET `/api/version` | Three consecutive JSON 200 pairs with matching timestamp and auth contract, tied to the expected deployment SHA. For unknown revision require independent build provenance. |
   | Auth through Pages | Invalid signup 400 without delivery, wrong password 401, anonymous profile 401, fixture login 201, protected profile 200 with both retained and new sessions. Verify permitted Google login separately. |
   | Persistence | Save a synthetic username, read it back across the route change, remove and re-read. Check lifecycle state and one worker. On timeout read current state before retrying a write. |
   | Visitor isolation | In a fresh window exhaust visitor A's login budget until 429. Visitor B on a distinct network must still sign in. Supplied identity headers must not reset A's budget. Wait for reset and verify recovery. |

   Pages replaces incoming proof and client identity with trusted ingress
   information and strips raw `CF-Connecting-IP` for custom origins. Verify
   the [handler](../apps/mehrchain-frontend/functions/api/%5B%5Bpath%5D%5D.js)
   and [backend tracker](../apps/mehrchain-backend/src/app/auth/auth-throttling.ts)
   together. A healthy direct endpoint alone misses broken forwarding.

3. **Stop on the first unexpected status, timeout, HTML challenge, identity
   mismatch, shared throttle, lost write, duplicate worker, restart, unsafe
   target or rollback deadline.** Before switching keep the old route.
   After switching gate writes immediately and choose the path below.
   Record UTC times, revisions, expected and actual statuses, rollback
   duration through verified recovery, cleanup and gaps. Remove fixtures,
   disposable resources and temporary access after verification.

## A. Application or proxy failure with intact compatible data

1. Drain and stop the candidate. Restart the saved incumbent digest with
   its prior runtime references on the same database. Verify direct health.
2. Restore the previous Pages bundle and matching origin and proof together,
   redeploy and repeat the full matrix. For a Deplexo incumbent, clearing
   the override selects historical Render and can route traffic incorrectly.
3. Resume writes only after verification and single-worker confirmation.
   If the incumbent fails, stay in maintenance and escalate to the owner.
   Preserve successful writes. An application failure alone never warrants
   replacing the database.

## B. Suspected data loss or corruption

1. Stop all writers and scheduled jobs, isolate the suspect database and
   preserve its state and timeline. Escalate to the database owner. Identify
   the last consistent encrypted recovery point before the incident.
2. Under [T80](roadmap/tasks/T80.md) authorization restore to a clean,
   separate PostgreSQL target with outbound delivery blocked. Verify backup
   integrity, schema history, aggregate counts, relationships and synthetic
   account access. Repeat on another clean target and measure recovery time.
3. Compare snapshot age and missing writes with the agreed loss budget.
   Reconcile later valid writes without duplicates. If proof or keys are
   missing, retain isolation and seek another verified copy. Require separate
   approval for any data loss, promotion and writer restart. Keep the original
   for investigation. Record sanitized outcomes and securely retire test copies.

[Historical walkthrough and limitations](roadmap/evidence/2026-12-30-t79.md)
