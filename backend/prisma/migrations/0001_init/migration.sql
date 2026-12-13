-- CreateEnum
CREATE TYPE "AmbulanceType" AS ENUM ('ALS', 'BLS');

-- CreateEnum
CREATE TYPE "AmbulanceStatus" AS ENUM ('available', 'busy');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('critical', 'urgent', 'normal');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('requested', 'assigned', 'en_route', 'at_pickup', 'to_hospital', 'completed', 'cancelled');

-- CreateTable
CREATE TABLE "Ambulance" (
    "id" TEXT NOT NULL,
    "vehicleNumber" TEXT NOT NULL,
    "type" "AmbulanceType" NOT NULL,
    "status" "AmbulanceStatus" NOT NULL DEFAULT 'available',
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ambulance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "patientName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "hospital" TEXT NOT NULL,
    "pickupLat" DOUBLE PRECISION NOT NULL,
    "pickupLng" DOUBLE PRECISION NOT NULL,
    "priority" "Priority" NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'requested',
    "ambulanceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingStatusEvent" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "from" "BookingStatus",
    "to" "BookingStatus" NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingStatusEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Ambulance_vehicleNumber_key" ON "Ambulance"("vehicleNumber");

-- CreateIndex
CREATE INDEX "Booking_status_priority_createdAt_idx" ON "Booking"("status", "priority", "createdAt");

-- CreateIndex
CREATE INDEX "BookingStatusEvent_bookingId_at_idx" ON "BookingStatusEvent"("bookingId", "at");

-- Backstop constraint: one ambulance cannot hold two active bookings concurrently
CREATE UNIQUE INDEX "one_active_booking_per_ambulance"
ON "Booking"("ambulanceId")
WHERE "status" IN ('assigned', 'en_route', 'at_pickup', 'to_hospital');

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_ambulanceId_fkey" FOREIGN KEY ("ambulanceId") REFERENCES "Ambulance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingStatusEvent" ADD CONSTRAINT "BookingStatusEvent_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
