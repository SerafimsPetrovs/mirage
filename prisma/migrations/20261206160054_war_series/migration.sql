-- CreateTable
CREATE TABLE "WarSeason" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "titleRu" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "taglineRu" TEXT NOT NULL DEFAULT '',
    "taglineEn" TEXT NOT NULL DEFAULT '',
    "bible" TEXT NOT NULL DEFAULT '',
    "frontA" INTEGER NOT NULL DEFAULT 4,
    "maxTurns" INTEGER NOT NULL DEFAULT 12,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "winnerKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "WarFaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seasonId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "nameRu" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "mottoRu" TEXT NOT NULL DEFAULT '',
    "mottoEn" TEXT NOT NULL DEFAULT '',
    "leader" TEXT NOT NULL DEFAULT '',
    "hue" INTEGER NOT NULL DEFAULT 220,
    "army" INTEGER NOT NULL DEFAULT 60,
    "supplies" INTEGER NOT NULL DEFAULT 60,
    "morale" INTEGER NOT NULL DEFAULT 60,
    "intel" INTEGER NOT NULL DEFAULT 20,
    "chest" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "WarFaction_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "WarSeason" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarMember" (
    "userId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "factionId" TEXT NOT NULL,
    "renown" INTEGER NOT NULL DEFAULT 0,
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("userId", "seasonId"),
    CONSTRAINT "WarMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarMember_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "WarSeason" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarMember_factionId_fkey" FOREIGN KEY ("factionId") REFERENCES "WarFaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarTurn" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seasonId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "closesAt" DATETIME NOT NULL,
    "seed" INTEGER,
    "report" TEXT,
    "resolvedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WarTurn_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "WarSeason" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarOption" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "turnId" TEXT NOT NULL,
    "factionId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "action" TEXT NOT NULL DEFAULT '',
    "labelRu" TEXT NOT NULL,
    "labelEn" TEXT NOT NULL,
    CONSTRAINT "WarOption_turnId_fkey" FOREIGN KEY ("turnId") REFERENCES "WarTurn" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarOption_factionId_fkey" FOREIGN KEY ("factionId") REFERENCES "WarFaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarVote" (
    "userId" TEXT NOT NULL,
    "turnId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "factionId" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("userId", "turnId", "kind"),
    CONSTRAINT "WarVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarVote_turnId_fkey" FOREIGN KEY ("turnId") REFERENCES "WarTurn" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarVote_factionId_fkey" FOREIGN KEY ("factionId") REFERENCES "WarFaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarVote_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "WarOption" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarDonation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "factionId" TEXT NOT NULL,
    "turnId" TEXT,
    "coins" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WarDonation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarDonation_factionId_fkey" FOREIGN KEY ("factionId") REFERENCES "WarFaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarDonation_turnId_fkey" FOREIGN KEY ("turnId") REFERENCES "WarTurn" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarEpisode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seasonId" TEXT NOT NULL,
    "factionId" TEXT,
    "view" TEXT NOT NULL,
    "turnNumber" INTEGER NOT NULL,
    "titleRu" TEXT NOT NULL DEFAULT '',
    "titleEn" TEXT NOT NULL DEFAULT '',
    "script" TEXT NOT NULL DEFAULT '',
    "videoUrl" TEXT,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WarEpisode_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "WarSeason" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarEpisode_factionId_fkey" FOREIGN KEY ("factionId") REFERENCES "WarFaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarPass" (
    "userId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("userId", "seasonId"),
    CONSTRAINT "WarPass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarPass_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "WarSeason" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarUnlock" (
    "userId" TEXT NOT NULL,
    "episodeId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("userId", "episodeId"),
    CONSTRAINT "WarUnlock_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarUnlock_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "WarEpisode" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarEnlist" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL,
    "factionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "coins" INTEGER NOT NULL DEFAULT 0,
    "fellTurn" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WarEnlist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarEnlist_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "WarSeason" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WarEnlist_factionId_fkey" FOREIGN KEY ("factionId") REFERENCES "WarFaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "WarSeason_slug_key" ON "WarSeason"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "WarFaction_seasonId_key_key" ON "WarFaction"("seasonId", "key");

-- CreateIndex
CREATE INDEX "WarMember_factionId_renown_idx" ON "WarMember"("factionId", "renown");

-- CreateIndex
CREATE UNIQUE INDEX "WarTurn_seasonId_number_key" ON "WarTurn"("seasonId", "number");

-- CreateIndex
CREATE INDEX "WarOption_turnId_factionId_idx" ON "WarOption"("turnId", "factionId");

-- CreateIndex
CREATE INDEX "WarDonation_factionId_createdAt_idx" ON "WarDonation"("factionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WarEpisode_seasonId_view_turnNumber_key" ON "WarEpisode"("seasonId", "view", "turnNumber");

-- CreateIndex
CREATE INDEX "WarEnlist_seasonId_status_idx" ON "WarEnlist"("seasonId", "status");
