import "dotenv/config";
import {
  PrismaClient,
  Role,
  AssetCategory,
  AssetStatus,
  BookingStatus,
  OptionType,
} from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { SEED_ASSETS } from "./asset-data";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Clear mutable tables. Users are re-upserted below so their IDs are stable.
  await prisma.booking.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.userCategoryQuota.deleteMany();

  const passwordHash = await bcrypt.hash("Password1234", 12);

  const ALL_CATEGORIES: AssetCategory[] = [
    AssetCategory.COMPUTER,
    AssetCategory.CONSOLE,
    AssetCategory.NETWORK,
    AssetCategory.CAMERA,
    AssetCategory.OTHER,
  ];

  async function seedCategoryQuotas(userId: string, quota: number) {
    await prisma.userCategoryQuota.createMany({
      data: ALL_CATEGORIES.map((category) => ({ userId, category, quota })),
    });
  }

  // ─── Users (upsert) ──────────────────────────────────
  const admin1 = await prisma.user.upsert({
    where: { email: "admin@esportunited.com" },
    update: { name: "Admin User", passwordHash, role: Role.ADMIN, activeBookingsQuota: 10 },
    create: {
      name: "Admin User",
      email: "admin@esportunited.com",
      passwordHash,
      role: Role.ADMIN,
      activeBookingsQuota: 10,
    },
  });

  const admin2 = await prisma.user.upsert({
    where: { email: "superadmin@esportunited.com" },
    update: { name: "Super Admin", passwordHash, role: Role.ADMIN, activeBookingsQuota: 10 },
    create: {
      name: "Super Admin",
      email: "superadmin@esportunited.com",
      passwordHash,
      role: Role.ADMIN,
      activeBookingsQuota: 10,
    },
  });

  const user1 = await prisma.user.upsert({
    where: { email: "alice@esportunited.com" },
    update: { name: "Alice Johnson", passwordHash, role: Role.USER, activeBookingsQuota: 5 },
    create: {
      name: "Alice Johnson",
      email: "alice@esportunited.com",
      passwordHash,
      role: Role.USER,
      activeBookingsQuota: 5,
    },
  });

  const user2 = await prisma.user.upsert({
    where: { email: "bob@esportunited.com" },
    update: { name: "Bob Smith", passwordHash, role: Role.USER, activeBookingsQuota: 3 },
    create: {
      name: "Bob Smith",
      email: "bob@esportunited.com",
      passwordHash,
      role: Role.USER,
      activeBookingsQuota: 3,
    },
  });

  const user3 = await prisma.user.upsert({
    where: { email: "charlie@esportunited.com" },
    update: { name: "Charlie Lee", passwordHash, role: Role.USER, activeBookingsQuota: 5 },
    create: {
      name: "Charlie Lee",
      email: "charlie@esportunited.com",
      passwordHash,
      role: Role.USER,
      activeBookingsQuota: 5,
    },
  });

  // ─── Per-category quotas ────────────────────────────
  await seedCategoryQuotas(admin1.id, 10);
  await seedCategoryQuotas(admin2.id, 10);
  await seedCategoryQuotas(user1.id, 5);
  await seedCategoryQuotas(user2.id, 3);
  await seedCategoryQuotas(user3.id, 5);

  // ─── Assets (generated from xlsx via scripts/generate-assets.py) ──
  const createdAssets = await prisma.$transaction(
    SEED_ASSETS.map((a) => prisma.asset.create({ data: a }))
  );

  // ─── Sample bookings ────────────────────────────────
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const twoWeeks = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  // Pick a few bookable assets (first AVAILABLE of each a few indices)
  const bookable = createdAssets.filter((a) => a.status === AssetStatus.AVAILABLE);

  if (bookable.length >= 3) {
    await prisma.booking.createMany({
      data: [
        {
          userId: user1.id,
          assetId: bookable[0].id,
          eventName: "CS2 Practice Night",
          startDate: now,
          endDate: nextWeek,
          status: BookingStatus.ACTIVE,
        },
        {
          userId: user2.id,
          assetId: bookable[Math.min(10, bookable.length - 1)].id,
          eventName: "FIFA Tournament",
          startDate: tomorrow,
          endDate: nextWeek,
          status: BookingStatus.PENDING,
        },
        {
          userId: user3.id,
          assetId: bookable[Math.min(20, bookable.length - 1)].id,
          eventName: "Rocket League Scrim",
          startDate: nextWeek,
          endDate: twoWeeks,
          status: BookingStatus.ACTIVE,
        },
      ],
    });
  }

  // ─── Category options (sample per-category booking add-ons) ──
  await prisma.categoryOption.deleteMany();

  await prisma.categoryOption.createMany({
    data: [
      // COMPUTER
      {
        category: AssetCategory.COMPUTER,
        label: "Include monitor",
        type: OptionType.BOOLEAN,
        sortOrder: 10,
      },
      {
        category: AssetCategory.COMPUTER,
        label: "Include headset",
        type: OptionType.BOOLEAN,
        sortOrder: 20,
      },
      {
        category: AssetCategory.COMPUTER,
        label: "Peripherals needed",
        type: OptionType.SELECT,
        selectChoices: JSON.stringify([
          "Mouse only",
          "Keyboard only",
          "Mouse + keyboard",
          "None",
        ]),
        sortOrder: 30,
      },
      {
        category: AssetCategory.COMPUTER,
        label: "Special setup notes",
        type: OptionType.TEXT,
        required: false,
        sortOrder: 40,
      },
      // CONSOLE
      {
        category: AssetCategory.CONSOLE,
        label: "Number of controllers",
        type: OptionType.NUMBER,
        required: true,
        defaultValue: "2",
        sortOrder: 10,
      },
      {
        category: AssetCategory.CONSOLE,
        label: "Include games",
        type: OptionType.TEXT,
        helpText: "Which games do you need?",
        sortOrder: 20,
      },
      // CAMERA
      {
        category: AssetCategory.CAMERA,
        label: "Include tripod",
        type: OptionType.BOOLEAN,
        sortOrder: 10,
      },
      {
        category: AssetCategory.CAMERA,
        label: "SD card size",
        type: OptionType.SELECT,
        selectChoices: JSON.stringify(["64GB", "128GB", "256GB"]),
        sortOrder: 20,
      },
      // NETWORK
      {
        category: AssetCategory.NETWORK,
        label: "Cable length (meters)",
        type: OptionType.NUMBER,
        sortOrder: 10,
      },
      // OTHER — intentionally left empty
    ],
  });

  // ─── Stats ──────────────────────────────────────────
  const byCategory: Record<AssetCategory, number> = {
    COMPUTER: 0,
    CONSOLE: 0,
    NETWORK: 0,
    CAMERA: 0,
    OTHER: 0,
  };
  const byStatus: Record<AssetStatus, number> = {
    AVAILABLE: 0,
    MAINTENANCE: 0,
    RETIRED: 0,
  };
  for (const a of createdAssets) {
    byCategory[a.category]++;
    byStatus[a.status]++;
  }

  console.log("Seed data created successfully!");
  console.log(`  Users: 2 admins, 3 users`);
  console.log(`  Assets: ${createdAssets.length} total`);
  console.log(`    by category:`, byCategory);
  console.log(`    by status:  `, byStatus);
  console.log(`  Bookings: 3 samples`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
