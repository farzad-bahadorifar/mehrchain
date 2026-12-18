# MehrChain — Active roadmap

<!-- Generated index: node scripts/roadmap.cjs render. Edit this intro or tasks.json, not the generated table. -->

**Start here before development, diagnosis, design or adding tasks.** Each active
row is one independently verifiable outcome. Its card defines inputs, scope,
starting files, steps, acceptance and verification. Do not add vague umbrellas
such as "improve UI", "finish authentication" or "test everything".

## Read first: known facts and why this path was chosen

Read [decision memory](roadmap/context.md), [workflow](roadmap/workflow.md) and
[product direction](roadmap/direction.md). Every card links its applicable D-ID records.

| Known constraint | Consequence for the next contributor |
| --- | --- |
| [D-001: Mero's first color](roadmap/context.md#d-001) | No custom palette/save before one habit reaches 21 consecutive days. Then the user chooses/names a color. Later slots use a separate ladder. |
| [D-002: Resend email](roadmap/context.md#d-002) | The recorded domain/sender/configuration prerequisites are not ready. Do not rediscover this as an unexplained OTP bug unless conditions change. |
| [D-003: SMS](roadmap/context.md#d-003) | Not a current route per the owner. Do not invent a provider-related cause or automatically implement SMS. |
| [D-004: live username](roadmap/context.md#d-004) | T72 restored ingress. T29 still needs authorized production username save and removal checks. |
| [D-008: completion-only support](roadmap/context.md#d-008) | Completion creates a support card and may be acknowledged the next morning. T33/T34 record the approved contract and design; T61-T63 track their implementation. |
| [D-009: experiences and memories](roadmap/context.md#d-009) | Finite experiences, joint outcomes and new Endless attempts differ from the current lifecycle. Settle contracts before Journey wireframes or implementation. |
| [D-011: Why and reminders](roadmap/context.md#d-011) | Timing and platform delivery are not accepted yet. Inventory first; choose an exact schedule and nudge cap, preserving private optional Why. |

Each record identifies source/date, reason, current action, work not to repeat and
reopening conditions. Owner statements, old observations and fresh live tests are
not interchangeable evidence.

## V2 decision and completed outcome

The owner approved V2 on 2026-10-29. Scoped palette/Profile/Badges/Colors designs
closed as T20/T22/T23/T24. Their local implementation is also Done with evidence:

- **T26:** apply V2 interface tokens independently of saved Mero colors.
- **T27:** complete Profile A with real Account, Badges, Colors and Appearance routes.
- **T28:** explicit username cancel/removal and useful save-error feedback; no live-backend repair claim.

Completion evidence is in the [completed ledger](roadmap/completed.md) and each card.
Home/Chain/Journey specimens did not authorize new business logic. **T29 alone**
owns the actual deployed username diagnosis.

## Working and adding tasks

1. Check [known decisions](roadmap/context.md), [workflow](roadmap/workflow.md), active/completed cards and duplicates.
2. Define one observable result. Independent results need independent tasks;
   essential parts of one result belong in its acceptance checklist with evidence.
3. Fill the [template](roadmap/task-template.json), then use `node scripts/roadmap.cjs add --file <path> --date YYYY-MM-DD`.
   If the decision itself is unclear, use the [question notebook](roadmap/opportunities.md)
   and ask one concrete clarification. If only the solution/location is unknown
   but the question is bounded, register an analysis task rather than inventing a code path.
4. UI work follows the [wireframe contract](ui_ux_discovery_plan.md) inside
   **MehrChain's existing design system, shell and components**. Analysis, code and
   target-environment acceptance each have explicit deliverables.
5. Done requires evidence for every criterion and leaves the active queue.
   A later regression becomes a linked bug; previous completion history is preserved.

## History and GitHub Project

- [Completed](roadmap/completed.md): exact outcomes/evidence outside the active queue.
- [Withdrawn](roadmap/dropped.md): IDs and removal reasons remain; withdrawal is not Done.
- [Legacy disposition](roadmap/legacy.md): completed, superseded and withdrawn old definitions with reasons.
- [Pre-V2 registry](development_roadmap_history_v2_2026-10-29.md) and
  [earlier evidence](development_roadmap_history_2026-10-29.md): dated history.
- [Product/release policy](roadmap/policies.md): fixed constraints; removing backlog does not certify release readiness.
- [Decisions](roadmap/context.md), [direction](roadmap/direction.md), [future questions](roadmap/opportunities.md): context separate from execution.
- One executable task maps to one issue. The owner creates issues/Project items;
  local tooling only records URLs. It never creates/closes issues, changes Project
  status, commits, pushes or deploys automatically.
- Do not run the retired `sync-roadmap-tasks.cjs` / `update-github-roadmap.cjs` bulk scripts.

## October 29 request batch and execution order

The [sanitized intake and image map](roadmap/evidence/owner-intake-2026-10-29.md) assigns
each owner request to exactly one card, T33-T53. The repeated text attachment was
byte-identical and was registered once. No product behavior or UI analysis is
marked complete by adding these cards.

| Workstream (navigation only, not a parent task) | Exact leaf cards | Order |
| --- | --- | --- |
| Completion-only support and Chain views | T33, T34 | Eligibility contract first; then Connect/Show up wireframe |
| Experiences, attempts and pair outcomes | T35, T36, T37 | Experience model -> Endless attempts -> joint outcomes |
| Journey memories | T38, T39, T40 | Entry after T35; solo after T36/T38, shared after T37/T38 |
| Notifications and private motivation | T41, T42, T43, T44 | Inventory first; exact Why/reminder/nudge decisions follow card dependencies |
| Small presentation decisions | T45, T46, T47, T49 | Counts after T33; title/identity/acceptance can be reviewed independently |
| Diagnoses and responsive evidence | T48, T50, T51, T52 | Independent bounded reports/flow review; no whole-app repair umbrella |
| Confirmed sentinel-label bug | T53 | Local Endless label only; independent of proposed domain changes |

**T33's support analysis is complete** with the November 3 completion-card and
next-morning acknowledgement decision; see the [report](roadmap/evidence/t33-completion-support-gate.md).
**T34, T47 and T49 designs are accepted as of November 5**: Connect/Show up with
default Show up, no @ in displayed identities, and native invitation selection
with the complete selected title below it. See their task cards and version
decision logs. The local T48 SVG repair, T35/T41 foundation analyses, and T52
update-notice investigation have evidence in the completed ledger; these results
do not establish deployment or phone acceptance. A Ready card with unmet
dependencies is defined but cannot start yet.
Each UI card names its same-system `index.html`, checklist and version decision;
only an approved result can become a separate implementation card. Pure domain or
technical reports do not need an invented UI.

**Main integration, November 18:** See the [integration evidence](roadmap/evidence/2026-11-18-main-integration.md)
for the local Chain implementation, WebGL recovery, session retry diagnostics,
Android drawable verification, and remaining live/device gates. The original
[pre-merge review](roadmap/evidence/2026-11-18-pre-merge-review.md) is preserved as history.
T57 retains its main-branch Mero identity; the completed Quick Dev Sign-In record
moved to T64 without changing its acceptance evidence.

**Release candidate 1.0.0-rc.5 (Android code 5):** The
[release handoff](roadmap/evidence/2026-11-18-rc5-release.md) records the Colors and
Service Worker checks, reviewed migration order, signed candidate workflow,
publication commands, and phone checklist. T67 passed the
[production database gate](roadmap/evidence/2026-11-18-rc5-rollout.md); T68 owns the
signed in-place upgrade before tagging. The stable-only Android updater
intentionally excludes this prerelease.

**RC6 authentication hotfix:** See the [rate-limit and release evidence](roadmap/evidence/2026-11-19-rc6-auth.md)
for T70, the unchanged verification requirements, and the separate web preview tag.
The [production ingress and Android signing follow-up](roadmap/evidence/2026-11-19-production-ingress.md)
records the live upstream 429, the API error handling change, and the exact signer
of the public RC3 APK.

**Android 1.0.0:** The [signed baseline](roadmap/evidence/2026-11-19-android-1.0.0.md)
records the owner-approved separate Android installation and signing identity.

After the [Deplexo cutover](roadmap/evidence/2026-11-19-t72-hosting-rehearsal.md), [T29](https://github.com/farzad-bahadorifar/mehrchain/issues/88) needs a disposable production account. [T30](https://github.com/farzad-bahadorifar/mehrchain/issues/89) Profile phone
acceptance remains independent and is not replaced by T51. The November 2 owner
request supersedes the unexecuted T31 study; its history is retained as Dropped.
T54 owns the local whole-belly drag repair, T55 the separate local startup-style
fix, and [T56](https://github.com/farzad-bahadorifar/mehrchain/issues/113) the installed Android PWA cold-start acceptance after deployment.
See [D-012](roadmap/context.md#d-012) and the [interaction evidence](roadmap/evidence/t54-mero-light.md) /
[startup evidence](roadmap/evidence/t55-startup-styles.md). Future topics use the same intake path. All
project-authored development material, issue/PR text and application copy must be
English; see [contributing](../CONTRIBUTING.md).


## Active queue

| ID | Exact outcome | Type | Status | Priority |
| --- | --- | --- | --- | --- |
| [T29](roadmap/tasks/T29.md) | Identify why the deployed username route fails | analysis | Blocked | P1 |
| [T30](roadmap/tasks/T30.md) | Check Profile V2 on Android Chrome and installed PWA | verification | Blocked | P1 |
| [T56](roadmap/tasks/T56.md) | Verify cold-start Welcome styling on installed Android PWA | verification | Blocked | P1 |

Updated: 2026-12-18, Asia/Tehran. Next ID: T74.

This table is generated; [tasks.json](roadmap/tasks.json) owns task status.
