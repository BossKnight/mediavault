---
paths:
  - "**/*.test.{ts,tsx}"
  - "**/*.spec.{ts,tsx}"
  - "tests/**/*"
---
# Testing Conventions (Vitest & Playwright)

## Test Placement & Naming
- Place unit and component tests adjacent to source files (`component.test.tsx`, `action.test.ts`).
- Place multi-page user flows in `tests/e2e/*.spec.ts` (Playwright).
- Name tests after observable user or API behavior (`returns 401 when session is missing`), not internal function names.

## Mocking & Database Isolation
- Do not mock Prisma with brittle manual objects; test database logic against a dedicated test Postgres database (resetting tables between suites) or use `vitest-mock-extended` only for isolated unit tests.
- Mock third-party external APIs (Stripe, Resend, OAuth providers) at the network or SDK boundary.
- Query UI elements by accessible roles and labels (`getByRole`, `getByLabelText`) rather than Tailwind classes or `data-testid`.
