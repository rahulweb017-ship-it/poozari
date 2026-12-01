-- Places for the astrology place picker (GeoNames, CC BY 4.0). Empty until
-- `pnpm --filter @poozari/api places:import` loads it; until then the picker
-- falls back to the built-in list of major cities.
-- CreateTable
CREATE TABLE "GeoName" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT NOT NULL DEFAULT '',
    "searchKey" TEXT NOT NULL,
    "district" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT '',
    "countryCode" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "tz" TEXT NOT NULL,
    "population" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GeoName_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeoNameHindi" (
    "geoNameId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "GeoNameHindi_pkey" PRIMARY KEY ("geoNameId","name")
);

-- CreateIndex
CREATE INDEX "GeoName_searchKey_idx" ON "GeoName"("searchKey" text_pattern_ops);

-- CreateIndex
CREATE INDEX "GeoNameHindi_name_idx" ON "GeoNameHindi"("name" text_pattern_ops);

-- AddForeignKey
ALTER TABLE "GeoNameHindi" ADD CONSTRAINT "GeoNameHindi_geoNameId_fkey" FOREIGN KEY ("geoNameId") REFERENCES "GeoName"("id") ON DELETE CASCADE ON UPDATE CASCADE;

