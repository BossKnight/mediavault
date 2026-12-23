# Testing Conventions

## Structure & Naming
- Place unit tests next to the source file (`[name].test.ts`) and integration/E2E tests in `tests/`.
- Follow the Arrange-Act-Assert (AAA) pattern with clear visual separation between setup, execution, and verification.
- Name tests after observable behavior, not implementation details (e.g., `returns 404 when order does not exist`, not `test getOrder`).

## Scope & Mocking
- Test behavior and edge cases: happy path, invalid inputs, empty states, and boundary failures.
- Mock external network calls, clocks, and third-party APIs; do not mock internal functions or modules you own. The only exceptions are `lib/prisma` and `lib/session`, which tests may mock.
- Keep tests deterministic and isolated—never rely on shared mutable state or execution order between tests.

## Definition of Done
- Every new feature or bug fix requires a corresponding unit or integration test.
- Run the targeted test file, typechecker, and linter before declaring a task complete, and include the passing output.
