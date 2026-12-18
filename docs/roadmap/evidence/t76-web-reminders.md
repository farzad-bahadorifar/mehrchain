# T76 — Web reminder honesty and non-native scheduling separation

Date: 2026-12-18, Asia/Tehran
Base revision: `a95c06a` + local T76 changes (pre-commit working tree)
Context references: [D-011](../context.md#d-011), [D-006](../context.md#d-006)

## Change summary

- Replaced the silent `if (!Capacitor.isNativePlatform()) { return true; }` stub in `apps/mehrchain-frontend/src/app/core/services/notification.service.ts` with explicit `ReminderScheduleResult` statuses (`scheduled`, `unsupported`, `permission-denied`, `failed`) backed by injectable `BROWSER_NOTIFICATION_ADAPTER` and `NATIVE_NOTIFICATION_ADAPTER` tokens.
- On non-native web, `scheduleDailyHabitReminder()` never returns `scheduled: true`: denied browser permission reports `permission-denied`, while granted/default/unavailable browser permission reports `unsupported` without firing a misleading permission prompt. On native, `scheduled: true` is returned only when permission is granted and `LocalNotifications.schedule()` resolves.
- Updated `apps/mehrchain-frontend/src/app/features/dashboard/dashboard.ts` and `apps/mehrchain-frontend/src/app/features/onboarding/onboarding.ts` to preserve saved habits while surfacing honest non-scheduled notices (`consumePendingNotice()` / `showToast()`), and updated `apps/mehrchain-frontend/src/app/shared/components/commitment-card/commitment-card.ts` and `commitment-card.html` so web cards show `<time> (not scheduled on web)` with `min-w-0 break-words` safe wrapping instead of implying an active web alarm.
- Added unit tests in `apps/mehrchain-frontend/src/app/core/services/notification.service.spec.ts` and updated `dashboard.spec.ts`, `onboarding.spec.ts`, and `commitment-card.spec.ts`.

## Verification

- `npx nx test mehrchain-frontend --watch=false --skip-nx-cache` (`NX_DAEMON=false`): **48/48** test files passed, **320/320** tests passed, 0 unhandled errors.
- `npm run build:frontend` (`NX_DAEMON=false`): AOT template/TypeScript production bundle succeeded (`Initial total 751.96 kB`, `GOOGLE_CLIENT_ID` unset locally).
- `node --test scripts/release-policy.test.mjs scripts/android-release.test.cjs scripts/pages-api.test.mjs`: **22/22** tests passed.

## Limitations

- Real browser/device reminder delivery remains governed by `T86`, `T89` (Web Push), and `T90` (Android physical device).
- Existing `parseInt` `'00'` fallback in reminder time parsing and reminder calls inside `handleGoogleSignIn` / `handleUpdateCommitment` remain outside `T76` scope.
