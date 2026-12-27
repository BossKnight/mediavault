## Project Overview
This project is a responsive web app for cataloging physical media collections of Movies, TV Shows, Video Games, Books, Comics, and Manga to reduce unwanted purchases.

Primary users are collectors who want easy cataloging and high-quality output.

The product optimizes for:
- visual polish
- clean responsive code
- speed of iteration

Avoid over-engineering. Prefer clarity over cleverness.

## Setup
In a fresh checkout, run `npm ci && npx prisma generate` before anything else.

## Architecture
- 'features/' contains feature-specific components
- 'lib/' contains business logic, utilities, Prisma, auth, and external API clients
- 'app/' contains routes and server components
- 'types/' contains shared Typescript types

Rules:
- Keep page-level composition in route files
- Keep side effects out of UI components when possible
- Prefer server-side data fetching unless client interactivity is required

## Coding Conventions
- Prefer functional components
- Prefer named exports for shared modules
- Keep components focused and composable
- Extract repeated logic into hooks or helpers
- Prefer descriptive variable names over abbreviations
- Do not leave dead code or commented-out blocks
- When you change a file that lint warns is too long (`max-lines`, `max-lines-per-function`), split it in the same pull request
- Do not use em dashes in comments

## UI and Design Rules
- Prefer spacious layouts and strong visual hierarchy
- Use restrained color usage; rely on typography, spacing, and contrast
- Buttons should have clear primary/secondary hierarchy
- Forms should be short, scannable, and mobile-friendly
- Every interactive element must have visible hover, focus, and disabled states
- Meet accessibility expectations for contrast, labels, and keyboard navigation

## Content Guidelines
- Use concise, confident language
- Prefer short paragraphs and scannable structure
- Avoid jargon
- When a change is visible to users, add a file for it in the same pull request: `lib/changelog-entries/<date>/<what-changed>.ts`, like the ones there. Leave out internal work
- `<date>` is the Pacific day the pull request merges. If the merge slips to a later day, move the file to that day's folder before merging. The page joins a day's files into one entry
- Don't add lines to another pull request's file. Give a change people will look for a `headline` of a few words, which becomes part of the day's title
- Put each line under the section it affects, or under `APP` for app-wide changes such as layout and new pages. Use `new` for features and improvements, `fixed` only for things that were broken
- The page hides a day's entry until midnight Pacific, so a new entry not showing yet is expected
- Before adding to it, check the earlier entries. Update or remove any that the change refines, replaces or contradicts

## Testing and Quality
While working, run the tests relevant to the modified logic. Before pushing:
- run `npm run typecheck`
- run `npm run lint`
- run `npm test`
- run `npm run test:db` (needs `TEST_DATABASE_URL`, see README) when queries, the schema or migrations change
- run `npm run build`
- run `npm run test:e2e` (needs the built app running, see README) when sign-in, adding or editing changes
- check UI changes in a browser at desktop and mobile widths

Testing rules:
- add unit tests for reusable logic
- name tests that query Postgres `*.db.test.ts`
- do not add heavy test scaffolding for simple presentation sections
- ensure responsive behavior for UI changes
- verify empty, loading, and error states where relevant

## File Placement Rules
- Add reusable primitives to 'components/ui'
- Put shared helpers in 'lib'
- Do not create a new abstraction for one-off usage, except to meet the size limits in `.claude/rules/general-style.md`
- Prefer editing existing components over creating near-duplicates

## Safety Rules
- Do not rename public API routes unless explicitly requested
- Get approval before changing `prisma/schema.prisma`, and commit the migration with it
- Keep API keys in `.env`, server-side only. Never commit them: this repository is public
- Never merge a pull request unless asked
- Do not modify auth flows unless the task requires it
- Preserve backward compatibility for shared components
- Flag major architectural changes before implementing them

## Next.js Version
This project's Next.js version has breaking changes, so APIs, conventions, and file structure may differ from your training data. Before writing any code, read the relevant guide in `node_modules/next/dist/docs/` and heed deprecation notices.
