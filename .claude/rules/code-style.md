# Code Style Guidelines

## General & Structure
- Keep files focused; extract functions over 40 lines or components over 200 lines into dedicated modules or hooks.
- Prefer early returns and guard clauses over deeply nested `if/else` blocks.
- Do not leave dead code, unused imports, or commented-out blocks.
- Add comments only to explain *why* a non-obvious decision was made, never *what* the code is doing.

## Naming & Exports
- Use descriptive names over abbreviations (e.g., `calculateInvoiceTotal`, not `calcInvTot`).
- Use `camelCase` for variables and functions, `PascalCase` for types/classes/components, `kebab-case` for file names, and `SCREAMING_SNAKE_CASE` for constants and env vars.
- Prefer named exports over default exports (except where required by framework routing).

## Types, Async & Error Handling
- Enforce strict typing; never use `any` or suppress linter/type errors without an explicit reason.
- Use `async/await` instead of chained `.then()` promises.
- Never swallow errors silently or throw raw strings; use the project's shared error helpers and return actionable messages.
- Validate all external inputs (API requests, env vars, user payloads) at the system boundary.