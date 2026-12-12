ALTER TABLE "User"
    ADD COLUMN "googleSubject" TEXT,
    ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX "User_googleSubject_key" ON "User"("googleSubject");

ALTER TABLE "Kill"
    ADD COLUMN "season" INTEGER NOT NULL DEFAULT 2026,
    ADD COLUMN "round" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'standard',
    ADD COLUMN "nextTargetId" INTEGER,
    ADD COLUMN "approvedAt" TIMESTAMP(3),
    ADD COLUMN "contestedAt" TIMESTAMP(3),
    ADD COLUMN "revertedAt" TIMESTAMP(3),
    ADD COLUMN "resolvedById" INTEGER,
    ADD COLUMN "resolvedByRole" TEXT;
ALTER TABLE "Kill" ALTER COLUMN "season" SET DEFAULT 2027;
DROP INDEX "Kill_victimId_key";
CREATE UNIQUE INDEX "Kill_active_victim_key" ON "Kill"("season", "round", "victimId") WHERE "revertedAt" IS NULL;
CREATE INDEX "Kill_season_round_victimId_idx" ON "Kill"("season", "round", "victimId");
CREATE INDEX "Kill_season_round_killerId_createdAt_idx" ON "Kill"("season", "round", "killerId", "createdAt");

INSERT INTO "GameConfiguration" ("key", "value") VALUES
    ('status', 'PREGAME'),
    ('sign_ups_open', 'no'),
    ('show_real_names', 'false'),
    ('ffa', 'false'),
    ('round', '1')
ON CONFLICT ("key") DO NOTHING;

-- Supabase's Data API roles have no direct access to game records.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Kill" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GameConfiguration" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TargetRules" ENABLE ROW LEVEL SECURITY;

CREATE TABLE "GameRound" (
    "season" INTEGER NOT NULL,
    "round" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "ffaStartedAt" TIMESTAMP(3),
    "playerIds" INTEGER[],
    CONSTRAINT "GameRound_pkey" PRIMARY KEY ("season", "round")
);
ALTER TABLE "GameRound" ENABLE ROW LEVEL SECURITY;
