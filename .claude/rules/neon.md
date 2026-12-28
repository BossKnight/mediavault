# Neon Tools

The `neon` and `neon-postgres` skills in `.claude/skills/` are unmodified copies from `neondatabase/agent-skills`. Load one only when the task involves Neon. Where a skill disagrees with this file or `CLAUDE.md`, this file and `CLAUDE.md` win.

They mention five other Neon skills (AI Gateway, Auth, Functions, Object Storage and Realtime). Those are left out on purpose because this app doesn't use those services. Do not install them unless the user asks.

## Access
- Prefer Neon's MCP tools when they are loaded. Use the CLI for what they cannot do.
- Run the CLI on demand with `npx -y neon@9.23.0 --no-analytics <command>`. Do not install it globally or add it to `package.json`.
- CLI commands that touch a Neon account need `NEON_API_KEY` in the environment. If it is missing, do not run `neon login`, and do not create a Claimable Neon project as a substitute. Use the MCP tools or tell the user.

## Changes to Neon
- Reading is fine. Get approval before anything that writes, including SQL writes, creating branches, `neon deploy` and enabling services.
- `neon link`, `neon checkout`, `neon deploy` and `neon env pull` can rewrite the local `.env`. Pass `--no-env-pull` to the first three, and ask before running `neon env pull`.
- Never commit or print connection strings, API keys or project IDs. This repository is public.

## Fit with this app
- Prisma owns the schema and migrations, NextAuth owns sign-in, and Vercel hosts the app. Do not introduce Drizzle, Neon Auth, Neon Functions or `neon.ts` unless the user asks.
- Object Storage, Functions, AI Gateway and Realtime exist only in some regions. Check the project's region before proposing one.

## Updating the skills
Skip the per-session update check that the `neon` skill asks for. When the user asks for an update, run `npx -y neon@9.23.0 --no-analytics skills update -y`, check that it kept to the two skills, read the diff, and open a pull request.
