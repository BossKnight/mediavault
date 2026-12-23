# General Style Guidelines

## General & Structure
- Keep files focused; extract functions over 40 lines or components over 200 lines into dedicated modules or hooks.
- Prefer early returns and guard clauses over deeply nested `if/else` blocks.
- Do not leave dead code, unused imports, or commented-out blocks.
- Add comments only to explain *why* a non-obvious decision was made, never *what* the code is doing.

## Naming & Exports
- Use descriptive names over abbreviations (e.g., `calculateInvoiceTotal`, not `calcInvTot`).
- Use `camelCase` for variables and functions, `PascalCase` for types/classes/components, `kebab-case` for file names, and `SCREAMING_SNAKE_CASE` for constants and env vars.
- Prefer named exports over default exports (except where required by framework routing).

## Async & Error Handling
- Never suppress linter errors without an explicit reason.
- Use `async/await` instead of chained `.then()` promises.
- Never swallow errors silently or throw raw strings; use the project's shared error helpers and return actionable messages.
- Validate all external inputs (API requests, env vars, user payloads) at the system boundary.

## Testing
- Follow the Arrange-Act-Assert (AAA) pattern with clear visual separation between setup, execution, and verification.
- Test edge cases as well as the happy path: invalid inputs, empty states, and boundary failures.
- Mock clocks; do not mock internal functions or modules you own. The exceptions are `lib/session`, which tests may mock, and Prisma, which follows `.claude/rules/testing.md`.
- Keep tests deterministic and isolated: never rely on shared mutable state or execution order between tests.

## Definition of Done
- Every new Server Action, Route Handler, or non-trivial utility requires a Vitest test covering the happy path, validation failure, and unauthorized state.
- Every other new feature or bug fix requires a corresponding unit or integration test.
- Run `npx vitest run <changed-test-file>` and `npx tsc --noEmit` before finishing any task. Run the linter too, and include the passing output.
