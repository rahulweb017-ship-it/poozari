-- Astrology hub: festival dates for the calendar, a cache for paid
-- astrology-provider responses, and birth profiles customers save.

-- CreateEnum
CREATE TYPE "FestivalKind" AS ENUM ('FESTIVAL', 'VRAT', 'EKADASHI', 'PURNIMA', 'AMAVASYA', 'SANKRANTI');

-- AlterTable
ALTER TABLE "Festival" ADD COLUMN     "date" DATE,
ADD COLUMN     "dateEnd" DATE,
ADD COLUMN     "descriptionHi" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "kind" "FestivalKind" NOT NULL DEFAULT 'FESTIVAL',
ADD COLUMN     "nameHi" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "AstrologyCache" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "AstrologyCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KundliProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gender" "Gender" NOT NULL DEFAULT 'UNSPECIFIED',
    "birthDate" TEXT NOT NULL,
    "birthTime" TEXT NOT NULL,
    "placeName" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "tz" TEXT NOT NULL,
    "isSelf" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KundliProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AstrologyCache_kind_key_key" ON "AstrologyCache"("kind", "key");

-- CreateIndex
CREATE INDEX "KundliProfile_userId_idx" ON "KundliProfile"("userId");

-- CreateIndex
CREATE INDEX "Festival_date_idx" ON "Festival"("date");

-- AddForeignKey
ALTER TABLE "KundliProfile" ADD CONSTRAINT "KundliProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
