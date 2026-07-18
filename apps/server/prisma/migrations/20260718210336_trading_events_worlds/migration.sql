-- AlterTable
ALTER TABLE "User" ADD COLUMN     "lastWorldId" TEXT;

-- AlterTable
ALTER TABLE "World" ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'OPEN';

-- CreateTable
CREATE TABLE "TradeOffer" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "villageId" TEXT NOT NULL,
    "offerWood" INTEGER NOT NULL DEFAULT 0,
    "offerClay" INTEGER NOT NULL DEFAULT 0,
    "offerIron" INTEGER NOT NULL DEFAULT 0,
    "askWood" INTEGER NOT NULL DEFAULT 0,
    "askClay" INTEGER NOT NULL DEFAULT 0,
    "askIron" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TradeOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradeShipment" (
    "id" TEXT NOT NULL,
    "fromVillageId" TEXT NOT NULL,
    "toVillageId" TEXT NOT NULL,
    "homeVillageId" TEXT NOT NULL,
    "merchantCount" INTEGER NOT NULL,
    "wood" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clay" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "iron" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'MARCHING',
    "departedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "arrivesAt" TIMESTAMP(3) NOT NULL,
    "jobId" TEXT NOT NULL,

    CONSTRAINT "TradeShipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "prizeWood" INTEGER NOT NULL DEFAULT 0,
    "prizeClay" INTEGER NOT NULL DEFAULT 0,
    "prizeIron" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventScore" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "baseline" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "EventScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerBadge" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerBadge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorldMessage" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorldMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TradeOffer_worldId_status_createdAt_idx" ON "TradeOffer"("worldId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "TradeShipment_homeVillageId_status_idx" ON "TradeShipment"("homeVillageId", "status");

-- CreateIndex
CREATE INDEX "TradeShipment_status_arrivesAt_idx" ON "TradeShipment"("status", "arrivesAt");

-- CreateIndex
CREATE INDEX "Event_worldId_status_endsAt_idx" ON "Event"("worldId", "status", "endsAt");

-- CreateIndex
CREATE INDEX "EventScore_eventId_score_idx" ON "EventScore"("eventId", "score" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "EventScore_eventId_playerId_key" ON "EventScore"("eventId", "playerId");

-- CreateIndex
CREATE INDEX "PlayerBadge_playerId_idx" ON "PlayerBadge"("playerId");

-- CreateIndex
CREATE INDEX "WorldMessage_worldId_createdAt_idx" ON "WorldMessage"("worldId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "TradeOffer" ADD CONSTRAINT "TradeOffer_villageId_fkey" FOREIGN KEY ("villageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeShipment" ADD CONSTRAINT "TradeShipment_fromVillageId_fkey" FOREIGN KEY ("fromVillageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradeShipment" ADD CONSTRAINT "TradeShipment_toVillageId_fkey" FOREIGN KEY ("toVillageId") REFERENCES "Village"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "World"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventScore" ADD CONSTRAINT "EventScore_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorldMessage" ADD CONSTRAINT "WorldMessage_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "World"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
