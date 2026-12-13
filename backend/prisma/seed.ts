import "dotenv/config";
import { PrismaClient, AmbulanceType } from "@prisma/client";

const prisma = new PrismaClient();

const SEED_AMBULANCES: ReadonlyArray<{
  vehicleNumber: string;
  type: AmbulanceType;
  lat: number;
  lng: number;
}> = [
  { vehicleNumber: "TS09-AMB-001", type: "ALS", lat: 17.4399, lng: 78.4983 }, // Secunderabad
  { vehicleNumber: "TS09-AMB-002", type: "ALS", lat: 17.4435, lng: 78.3772 }, // HITEC City
  { vehicleNumber: "TS09-AMB-003", type: "BLS", lat: 17.4401, lng: 78.3489 }, // Gachibowli
  { vehicleNumber: "TS09-AMB-004", type: "ALS", lat: 17.4126, lng: 78.4482 }, // Banjara Hills
  { vehicleNumber: "TS09-AMB-005", type: "BLS", lat: 17.4486, lng: 78.3908 }, // Madhapur
  { vehicleNumber: "TS09-AMB-006", type: "BLS", lat: 17.4948, lng: 78.3996 }, // Kukatpally
  { vehicleNumber: "TS09-AMB-007", type: "ALS", lat: 17.3457, lng: 78.5522 }, // LB Nagar
  { vehicleNumber: "TS09-AMB-008", type: "BLS", lat: 17.3616, lng: 78.4747 }, // Charminar
  { vehicleNumber: "TS09-AMB-009", type: "BLS", lat: 17.4058, lng: 78.5591 }, // Uppal
  { vehicleNumber: "TS09-AMB-010", type: "ALS", lat: 17.4440, lng: 78.4676 }, // Begumpet
  { vehicleNumber: "TS09-AMB-011", type: "BLS", lat: 17.4325, lng: 78.4070 }, // Jubilee Hills
  { vehicleNumber: "TS09-AMB-012", type: "ALS", lat: 17.3950, lng: 78.4350 }, // Mehdipatnam
];

async function main() {
  for (const amb of SEED_AMBULANCES) {
    await prisma.ambulance.upsert({
      where: { vehicleNumber: amb.vehicleNumber },
      update: {
        type: amb.type,
        lat: amb.lat,
        lng: amb.lng,
      },
      create: {
        vehicleNumber: amb.vehicleNumber,
        type: amb.type,
        status: "available",
        lat: amb.lat,
        lng: amb.lng,
      },
    });
  }
  console.log(`Seeded ${SEED_AMBULANCES.length} ambulances.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
