-- Chadhava: temple offering events, their items, and customer orders.
-- Orders snapshot each item (ChadhavaOrderItem) so editing or deleting an
-- item never rewrites order history. No sample events are inserted here;
-- the dev seed (prisma/seed.ts) adds them.

-- CreateEnum
CREATE TYPE "ChadhavaStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "ChadhavaEvent" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "summaryHi" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "descriptionHi" TEXT NOT NULL DEFAULT '',
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "templeId" TEXT,
    "scheduleLabel" TEXT NOT NULL DEFAULT '',
    "scheduleLabelHi" TEXT NOT NULL DEFAULT '',
    "eventDate" TIMESTAMP(3),
    "bookingClosesAt" TIMESTAMP(3),
    "benefits" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChadhavaEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChadhavaItem" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameHi" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "imageUrl" TEXT,
    "priceInr" INTEGER NOT NULL,
    "maxQuantity" INTEGER NOT NULL DEFAULT 10,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChadhavaItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChadhavaOrder" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "status" "ChadhavaStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "devoteeName" TEXT NOT NULL,
    "gotra" TEXT NOT NULL DEFAULT '',
    "sankalp" TEXT NOT NULL DEFAULT '',
    "contactPhone" TEXT NOT NULL,
    "contactEmail" TEXT,
    "amountInr" INTEGER NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "razorpayOrderId" TEXT,
    "razorpayPaymentId" TEXT,
    "razorpaySignature" TEXT,
    "paidAt" TIMESTAMP(3),
    "videoUrl" TEXT,
    "thumbnailUrl" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChadhavaOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChadhavaOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "itemId" TEXT,
    "name" TEXT NOT NULL,
    "nameHi" TEXT NOT NULL DEFAULT '',
    "priceInr" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "ChadhavaOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChadhavaEvent_slug_key" ON "ChadhavaEvent"("slug");

-- CreateIndex
CREATE INDEX "ChadhavaEvent_isActive_sortOrder_idx" ON "ChadhavaEvent"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "ChadhavaItem_eventId_idx" ON "ChadhavaItem"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "ChadhavaOrder_reference_key" ON "ChadhavaOrder"("reference");

-- CreateIndex
CREATE INDEX "ChadhavaOrder_customerId_idx" ON "ChadhavaOrder"("customerId");

-- CreateIndex
CREATE INDEX "ChadhavaOrder_eventId_idx" ON "ChadhavaOrder"("eventId");

-- CreateIndex
CREATE INDEX "ChadhavaOrder_status_idx" ON "ChadhavaOrder"("status");

-- CreateIndex
CREATE INDEX "ChadhavaOrder_razorpayOrderId_idx" ON "ChadhavaOrder"("razorpayOrderId");

-- CreateIndex
CREATE INDEX "ChadhavaOrderItem_orderId_idx" ON "ChadhavaOrderItem"("orderId");

-- AddForeignKey
ALTER TABLE "ChadhavaEvent" ADD CONSTRAINT "ChadhavaEvent_templeId_fkey" FOREIGN KEY ("templeId") REFERENCES "Temple"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChadhavaItem" ADD CONSTRAINT "ChadhavaItem_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ChadhavaEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChadhavaOrder" ADD CONSTRAINT "ChadhavaOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChadhavaOrder" ADD CONSTRAINT "ChadhavaOrder_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ChadhavaEvent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChadhavaOrderItem" ADD CONSTRAINT "ChadhavaOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ChadhavaOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChadhavaOrderItem" ADD CONSTRAINT "ChadhavaOrderItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ChadhavaItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
