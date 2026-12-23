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

## Tailwind CSS & TypeScript
- Use Tailwind utility classes for all styling; avoid inline `style={{}}` attributes unless values are dynamically computed at runtime.
- Use `cn()` (clsx + tailwind-merge) for conditional class merging instead of string template concatenation.
- Enforce strict TypeScript; never use `any`, `@ts-ignore`, or non-null assertions (`!`) without an explicit guard.
