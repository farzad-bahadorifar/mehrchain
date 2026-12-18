# T75 — Sanitized API error responses for unexpected exceptions

Date: 2026-12-18, Asia/Tehran
Base revision: `a95c06a` + local T75 changes (pre-commit working tree)
Context references: [D-006](../context.md#d-006)

## Change summary

- Updated `apps/mehrchain-backend/src/app/common/filters/all-exceptions.filter.ts` so non-`HttpException` `Error` instances no longer overwrite the static safe `500` client message (`Internal server error occurred. Please try again later.`) with `exception.message`, and unknown non-`Error` throws also log server-side only while returning the static `500` message without stack serialization.
- Preserved `HttpException` status/payload extraction (`400`, `401`, `403`, `404`, `409`) and `429` `Retry-After` / `Cache-Control: no-store` header forwarding.
- Added unit regression coverage in `apps/mehrchain-backend/src/app/common/filters/all-exceptions.filter.spec.ts` using synthetic markers (`SYNTHETIC_INTERNAL_MARKER_98123`, `SYNTHETIC_NON_ERROR_4567`), `BadRequestException` (`400`), and `HttpStatus.TOO_MANY_REQUESTS` (`429`) with `Retry-After-auth`.

## Verification

- `npx nx test mehrchain-backend --skip-nx-cache` (`NX_DAEMON=false`): **21/21** suites passed, **184/184** tests passed.
- `node --test scripts/release-policy.test.mjs scripts/android-release.test.cjs scripts/pages-api.test.mjs`: **22/22** tests passed (including 12/12 in `scripts/pages-api.test.mjs`).
- `npm run build:backend` (`NX_DAEMON=false`): compiled cleanly (`webpack compiled successfully`).

## Limitations

- Verification reflects local automated unit tests and production compilation on the working tree above; live Deplexo deployment verification remains separate from local code acceptance.
