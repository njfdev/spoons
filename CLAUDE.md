# Spoons

Spoons is an NCSSM game run on Next.js, NextAuth with Google, and PostgreSQL through Prisma. Use `develop` for development and reserve `main` for Vercel production. See [README.md](README.md) for the landing-only deployment, Supabase configuration, and release checklist.

- `lib/game.ts` owns round and elimination transactions.
- `lib/game-rules.ts` validates target assignments and elimination reports.
- `app/spoonmaster/` is the game dashboard. `app/admin/` manages gamemaster access.
- Run `npm ci` to install dependencies and generate the Prisma client. Run `npm test`, `npm run lint`, and `npm run build` to verify changes.
