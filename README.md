# Spoons 2027

NCSSM's Spoons game runs on Next.js, NextAuth with Google, and PostgreSQL through Prisma. The 2027 landing page counts down to February 1 at midnight Eastern.

## Deploy the landing page

1. Import `njfdev/spoons` into Vercel and keep `main` as the Production Branch. Development happens on `develop`.
2. Set `NEXT_PUBLIC_SPOONS_LANDING_ONLY=true` for the preview deployment of `develop`. Apply the same setting to the Production environment before releasing the public landing page from `main`.
3. Build using Node 24 and Vercel's Next.js preset. The landing page uses the configured Umami tracker and can build and run with no database or Google credentials.
4. Open the preview URL and check the countdown, rules, and a single Umami page view. The landing-only build redirects application pages and API routes to the homepage.

## Connect the game to Vercel and Supabase

Use a separate Supabase project for rehearsal. The old database is no longer available, so apply the checked-in migrations to an empty database. Supabase is used for PostgreSQL and the application continues using Google via NextAuth for sign-in.

| Variable                                   | Value                                                                                                                                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                             | Supabase transaction pooler connection string for the server-side application. Use TLS and the dedicated server-only role that owns the migrated game tables.                                    |
| `DIRECT_DATABASE_URL`                      | Direct or session-pooler connection string for migrations. Run migrations as the same dedicated role so it owns the game tables. Keep the direct connection string in the migration environment. |
| `NEXTAUTH_URL`                             | Canonical URL of this environment. Use a stable preview URL for OAuth rehearsals.                                                                                                                |
| `NEXTAUTH_SECRET`                          | A generated secret unique to this environment.                                                                                                                                                   |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Credentials for Google OAuth. Register the canonical URL followed by `/api/auth/callback/google`.                                                                                                |
| `SPOONS_ADMIN_EMAILS`                      | Comma-separated NCSSM Google account addresses. The owner has access to both `/admin` and `/spoonmaster`.                                                                                        |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`          | Browser Maps key restricted to this environment's website and the Maps JavaScript API. Set before building.                                                                                      |
| `NEXT_PUBLIC_SPOONS_LANDING_ONLY`          | Keep `true` for the announcement. Remove it or set it to `false` only for a deployment where gameplay is ready to open.                                                                          |

Install with `npm ci`, which generates the Prisma client. Apply migrations once from the migration environment with `npx prisma migrate deploy`. Application builds and Vercel functions never apply migrations. The game tables have RLS enabled with no browser policies. A non-owner runtime role needs explicit RLS policies in addition to table grants. Disable the Supabase Data API if this project uses PostgreSQL only.

Sign in as the owner using the configured school account and open `/admin`. To appoint another gamemaster, create their school account in `/spoonmaster` and grant the account gamemaster access in `/admin` during pregame. Run rehearsals with test accounts and keep staging isolated from student records.

## Run a round

- Registration starts closed. Open signups from `/spoonmaster` during pregame.
- Starting a round saves the valid target ring and roster, closes registration, and starts in standard mode.
- A gamemaster can enable free-for-all after the round starts. It lasts through the end of that round and applies a 15-minute interval between a player's elimination reports.
- Open **Eliminations** to review disputes in the order they were opened, or select **All Reports** to see approvals and reversals from the current round. Review remains available after ending a round. If a standard report has dependent eliminations, revert those first.
- Reset archives the previous round and returns to pregame. It preserves the original elimination and review records for the season summary.

## Rehearse on Vercel

1. Keep production in landing-only mode. Choose a stable preview URL for the full-game rehearsal, then connect a fresh Supabase staging project and apply the migrations. Set the preview's database URL and keep the production database separate.
2. Configure Google OAuth once the preview URL is known. Use the exact callback `https://<preview-host>/api/auth/callback/google`, set `NEXTAUTH_URL` to that preview origin, and use a preview-only secret. Add the owner's NCSSM account and the preview Maps key.
3. Turn off landing-only mode for the rehearsal deployment. Confirm the owner can open both staff dashboards, a gamemaster can only open the game dashboard, and a non-school account cannot sign in.
4. With test accounts, open and close signups, start a standard round, and report a test elimination from a mobile browser. Contest it, check that the report appears in **Open Disputes**, and check the outcome in **All Reports**. Switch to free-for-all, check the cooldown, then end and archive the round.
5. Confirm Umami receives a page view and test events and that the game works if the tracker is blocked. Verify the staging backup and restore process before enabling production gameplay.

## Local development and checks

Use Node 24 and a local PostgreSQL database. For the database-only Compose service, set `POSTGRES_PASSWORD` and a matching `DATABASE_URL` in `.env`. Then run `docker compose up -d db`, `npm ci`, `npx prisma migrate dev`, and `npm run dev`. Open `http://localhost:3000`.

Run `npm run lint`, `npm test`, and `npm run build`. For the integration test, use an empty, disposable PostgreSQL database named `spoons_testing`, apply `npx prisma migrate deploy`, and run `npm run test:integration`. CI runs the checks with a fresh PostgreSQL 16 service.

## Before the student launch

- [ ] Discuss student data with organizers. Decide who needs real names, hall and phone information, and raw map pins. Agree on notices, analytics and location retention, and what can be published.
- [ ] Rehearse with the separate Supabase project. Verify that Google returns the expected NCSSM Workspace domain and that the school account can sign in. Verify unregistered and non-school access, both staff dashboards, the campus map on mobile, end of round, and restoring a database backup.
- [ ] Configure uptime and error alerts for the production URL. Verify the exact production deploy and Umami page view before opening registration.
- [ ] After the rehearsal, collect feedback on the dispute queue and revisit a possible UI redesign.

## Season data

Umami records page views and the registration, elimination submission, and contest events. Event data contains no student identifiers or map coordinates. PostgreSQL retains the starting roster, round and mode timings, elimination report and occurrence times, student-selected campus pins, and review outcomes including reversals. A pin is a reported location. For a year-end heatmap, apply the agreed publication rules and aggregate the pins by campus area.
