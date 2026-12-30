---
paths:
  - "app/**/*.{ts,tsx}"
  - "components/**/*.{ts,tsx}"
  - "features/**/*.{ts,tsx}"
  - "lib/**/*.{ts,tsx}"
  - "types/**/*.ts"
  - "prisma/**/*.{prisma,sql,ts}"
---
# Code Style Guidelines (Next.js, Prisma & Tailwind)

## Next.js App Router & Components
- Default to React Server Components (RSC); add `"use client"` only when hooks, browser APIs, or event listeners are required.
- Keep `"use client"` boundaries as low in the component tree as possible.
- Validate all Route Handler payloads and Server Action inputs with Zod before touching the database.
- Never leak server-only secrets or raw database errors to Client Components.

## Prisma & PostgreSQL
- Import the singleton Prisma client from `@/lib/prisma` (never instantiate `new PrismaClient()` inside routes or components).
- Use `select` or `include` explicitly to avoid over-fetching sensitive columns (like password hashes).
- Wrap multi-step writes that must succeed or fail together in `prisma.$transaction()`.
- Never edit existing applied migration files; always generate a new migration via `npx prisma migrate dev`.
- Remove a column in two pull requests. A deploy migrates the database while the previous version is still serving, and Prisma reads every column in its schema, even ones the code never uses.
  1. Stop using the column, including in raw SQL, and mark its field `@ignore`. If it is required and has no default, make it optional in the same pull request, or new rows can't be saved.
  2. Once the first is live in production, delete the field and commit the migration that drops the column. After that, don't roll back to a version from before step 1.
- Remove a table the same way, with `@@ignore` on its model. Don't rename a column or table in place: add the new one, copy the data, then remove the old one in these two steps.

## Tailwind CSS & TypeScript
- Use Tailwind utility classes for all styling; avoid inline `style={{}}` attributes unless values are dynamically computed at runtime.
- Use `cn()` (clsx + tailwind-merge) for conditional class merging instead of string template concatenation.
- Enforce strict TypeScript; never use `any`, `@ts-ignore`, or non-null assertions (`!`) without an explicit guard.
