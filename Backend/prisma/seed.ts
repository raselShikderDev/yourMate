import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, ProductStatus, Role } from "@prisma/client";
import { directDatabaseUrl, env } from "../src/config/env.js";

// The seed performs hundreds of sequential round-trips (one upsert per variant
// inventory level). Neon's pooled endpoint can drop such a connection mid-run,
// so connect through the direct/unpooled URL for this batch job.
const adapter = new PrismaPg({ connectionString: directDatabaseUrl, max: 5 });
const prisma = new PrismaClient({ adapter });

const categories = [
  { slug: "workspace", name: "Workspace", description: "Thoughtful essentials for focused work." },
  { slug: "lighting", name: "Lighting", description: "Warm, practical light for every room." },
  { slug: "audio", name: "Audio", description: "Clear sound for work and downtime." },
  { slug: "everyday", name: "Everyday", description: "Useful objects made for daily life." },
] as const;

const brands = [
  { slug: "nordform", name: "Nordform", description: "Clean-lined workspace goods." },
  { slug: "luma", name: "Luma", description: "Considered lighting for modern spaces." },
  { slug: "sonder", name: "Sonder", description: "Sound designed to feel personal." },
  { slug: "fieldwork", name: "Fieldwork", description: "Durable accessories for daily routines." },
  { slug: "stillhouse", name: "Stillhouse", description: "Quiet objects with lasting appeal." },
] as const;

type ProductSeed = {
  slug: string;
  name: string;
  category: (typeof categories)[number]["slug"];
  brand: (typeof brands)[number]["slug"];
  priceCents: number;
};

const products: ProductSeed[] = [
  { slug: "arc-desk-organizer", name: "Arc Desk Organizer", category: "workspace", brand: "nordform", priceCents: 3400 },
  { slug: "folio-desk-mat", name: "Folio Desk Mat", category: "workspace", brand: "fieldwork", priceCents: 4900 },
  { slug: "rise-monitor-stand", name: "Rise Monitor Stand", category: "workspace", brand: "nordform", priceCents: 8900 },
  { slug: "line-pencil-cup", name: "Line Pencil Cup", category: "workspace", brand: "stillhouse", priceCents: 2200 },
  { slug: "frame-laptop-stand", name: "Frame Laptop Stand", category: "workspace", brand: "nordform", priceCents: 6900 },
  { slug: "tactile-notebook", name: "Tactile Notebook", category: "workspace", brand: "fieldwork", priceCents: 1800 },
  { slug: "interval-timer", name: "Interval Timer", category: "workspace", brand: "stillhouse", priceCents: 3900 },
  { slug: "fold-cable-tray", name: "Fold Cable Tray", category: "workspace", brand: "fieldwork", priceCents: 2700 },
  { slug: "beam-task-lamp", name: "Beam Task Lamp", category: "lighting", brand: "luma", priceCents: 11900 },
  { slug: "halo-table-lamp", name: "Halo Table Lamp", category: "lighting", brand: "luma", priceCents: 14900 },
  { slug: "glow-portable-light", name: "Glow Portable Light", category: "lighting", brand: "luma", priceCents: 7900 },
  { slug: "angle-wall-light", name: "Angle Wall Light", category: "lighting", brand: "luma", priceCents: 9900 },
  { slug: "dusk-bedside-lamp", name: "Dusk Bedside Lamp", category: "lighting", brand: "stillhouse", priceCents: 8900 },
  { slug: "column-floor-lamp", name: "Column Floor Lamp", category: "lighting", brand: "luma", priceCents: 19900 },
  { slug: "soft-glow-strip", name: "Soft Glow Strip", category: "lighting", brand: "luma", priceCents: 5900 },
  { slug: "studio-headphones", name: "Studio Headphones", category: "audio", brand: "sonder", priceCents: 17900 },
  { slug: "pocket-speaker", name: "Pocket Speaker", category: "audio", brand: "sonder", priceCents: 6900 },
  { slug: "room-speaker", name: "Room Speaker", category: "audio", brand: "sonder", priceCents: 22900 },
  { slug: "signal-earbuds", name: "Signal Earbuds", category: "audio", brand: "sonder", priceCents: 12900 },
  { slug: "desk-microphone", name: "Desk Microphone", category: "audio", brand: "sonder", priceCents: 15900 },
  { slug: "headphone-stand", name: "Headphone Stand", category: "audio", brand: "nordform", priceCents: 4900 },
  { slug: "woven-tote", name: "Woven Tote", category: "everyday", brand: "fieldwork", priceCents: 3900 },
  { slug: "daily-water-bottle", name: "Daily Water Bottle", category: "everyday", brand: "fieldwork", priceCents: 3500 },
  { slug: "carry-pouch", name: "Carry Pouch", category: "everyday", brand: "fieldwork", priceCents: 2900 },
  { slug: "ceramic-tray", name: "Ceramic Tray", category: "everyday", brand: "stillhouse", priceCents: 3200 },
  { slug: "weekend-blanket", name: "Weekend Blanket", category: "everyday", brand: "stillhouse", priceCents: 9900 },
  { slug: "travel-cable-kit", name: "Travel Cable Kit", category: "everyday", brand: "fieldwork", priceCents: 4500 },
  { slug: "key-loop", name: "Key Loop", category: "everyday", brand: "fieldwork", priceCents: 1900 },
  { slug: "paperweight-stone", name: "Paperweight Stone", category: "everyday", brand: "stillhouse", priceCents: 2400 },
  { slug: "everyday-mug", name: "Everyday Mug", category: "everyday", brand: "stillhouse", priceCents: 2600 },
];

const finishes = ["Graphite", "Sand", "Sage"] as const;

async function main(): Promise<void> {
  const customerPasswordHash = await Bun.password.hash(env.SEED_CUSTOMER_PASSWORD, {
    algorithm: "argon2id",
  });
  const staffPasswordHash = await Bun.password.hash(env.SEED_STAFF_PASSWORD, {
    algorithm: "argon2id",
  });

  await prisma.user.upsert({
    where: { email: "customer@yourMate.test" },
    update: { passwordHash: customerPasswordHash, role: Role.CUSTOMER },
    create: {
      email: "customer@yourMate.test",
      passwordHash: customerPasswordHash,
      role: Role.CUSTOMER,
      firstName: "Alex",
      lastName: "Morgan",
    },
  });

  await prisma.user.upsert({
    where: { email: "staff@yourMate.test" },
    update: { passwordHash: staffPasswordHash, role: Role.STAFF },
    create: {
      email: "staff@yourMate.test",
      passwordHash: staffPasswordHash,
      role: Role.STAFF,
      firstName: "Jordan",
      lastName: "Lee",
    },
  });

  // Elevated back-office accounts. These are always seeded so the one-click
  // sample-login (demoLogin) can sign in as ADMIN / SUPER_ADMIN, which never
  // checks a password. The password hash is random and unknown, so the account
  // cannot be used to sign in via the normal password path. If a real password
  // is supplied via SEED_ADMIN_PASSWORD / SEED_SUPER_ADMIN_PASSWORD, use it.
  // Demo admin: always seeded so the one-click sample-login (demoLogin) can
  // sign in as ADMIN. demoLogin never checks a password, so the hash is random
  // and unknown — the account cannot be used via the normal password path.
  // If a real password is supplied via SEED_ADMIN_PASSWORD, use it instead.
  const adminPasswordHash = env.SEED_ADMIN_PASSWORD
    ? await Bun.password.hash(env.SEED_ADMIN_PASSWORD, { algorithm: "argon2id" })
    : await Bun.password.hash(randomBytes(32).toString("hex"), { algorithm: "argon2id" });
  await prisma.user.upsert({
    where: { email: "admin@yourMate.test" },
    update: { passwordHash: adminPasswordHash, role: Role.ADMIN },
    create: {
      email: "admin@yourMate.test",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      firstName: "Casey",
      lastName: "Brooks",
    },
  });

  // Super-admin owner: provisioned once from SUPER_ADMIN_EMAIL /
  // SUPER_ADMIN_PASSWORD. On every DB load we check whether an account with
  // that email already exists; if it does, we do NOT recreate or alter it
  // (the owner's credentials are untouched) and log that it already exists.
  // The fixed superadmin@yourMate.test demo account is always seeded separately
  // for the one-click sample-login, using a random (unknown) hash.
  if (env.SUPER_ADMIN_EMAIL) {
    const existingSuperAdmin = await prisma.user.findUnique({
      where: { email: env.SUPER_ADMIN_EMAIL },
    });
    if (existingSuperAdmin) {
      console.log(`Super admin already exists at ${env.SUPER_ADMIN_EMAIL}; leaving it unchanged.`);
    } else {
      const superAdminPasswordHash = await Bun.password.hash(env.SUPER_ADMIN_PASSWORD ?? randomBytes(32).toString("hex"), {
        algorithm: "argon2id",
      });
      await prisma.user.create({
        data: {
          email: env.SUPER_ADMIN_EMAIL,
          passwordHash: superAdminPasswordHash,
          role: Role.SUPER_ADMIN,
          firstName: "Riley",
          lastName: "Stone",
        },
      });
    }
  }

  const superAdminDemoPasswordHash = await Bun.password.hash(randomBytes(32).toString("hex"), {
    algorithm: "argon2id",
  });
  await prisma.user.upsert({
    where: { email: "superadmin@yourMate.test" },
    update: { passwordHash: superAdminDemoPasswordHash, role: Role.SUPER_ADMIN },
    create: {
      email: "superadmin@yourMate.test",
      passwordHash: superAdminDemoPasswordHash,
      role: Role.SUPER_ADMIN,
      firstName: "Riley",
      lastName: "Stone",
    },
  });

  const categoryIds = new Map<string, string>();
  for (const category of categories) {
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, description: category.description },
      create: { ...category },
    });
    categoryIds.set(category.slug, record.id);
  }

  const brandIds = new Map<string, string>();
  for (const brand of brands) {
    const record = await prisma.brand.upsert({
      where: { slug: brand.slug },
      update: { name: brand.name, description: brand.description },
      create: { ...brand },
    });
    brandIds.set(brand.slug, record.id);
  }

  const primary = await prisma.warehouse.upsert({
    where: { code: "EAST" },
    update: { name: "East Distribution Centre" },
    create: { code: "EAST", name: "East Distribution Centre" },
  });
  const secondary = await prisma.warehouse.upsert({
    where: { code: "WEST" },
    update: { name: "West Distribution Centre" },
    create: { code: "WEST", name: "West Distribution Centre" },
  });

  for (const [index, item] of products.entries()) {
    const categoryId = categoryIds.get(item.category);
    const brandId = brandIds.get(item.brand);
    if (!categoryId || !brandId) throw new Error(`Missing category or brand for ${item.slug}`);

    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        description: `${item.name} is a considered ${item.category} essential built for everyday use.`,
        status: ProductStatus.ACTIVE,
        categoryId,
        brandId,
      },
      create: {
        slug: item.slug,
        name: item.name,
        description: `${item.name} is a considered ${item.category} essential built for everyday use.`,
        status: ProductStatus.ACTIVE,
        categoryId,
        brandId,
      },
    });

    // First 20 products have three finishes; last 10 have two: 80 variants total.
    const variantCount = index < 20 ? 3 : 2;
    for (let variantIndex = 0; variantIndex < variantCount; variantIndex += 1) {
      const finish = finishes[variantIndex];
      if (!finish) throw new Error("Invalid finish index");

      const sku = `SM-${String(index + 1).padStart(3, "0")}-${finish.slice(0, 3).toUpperCase()}`;
      const variant = await prisma.productVariant.upsert({
        where: { sku },
        update: {
          productId: product.id,
          name: finish,
          priceCents: item.priceCents + variantIndex * 200,
          isDefault: variantIndex === 0,
        },
        create: {
          productId: product.id,
          sku,
          name: finish,
          priceCents: item.priceCents + variantIndex * 200,
          isDefault: variantIndex === 0,
        },
      });

      for (const [warehouse, onHand] of [
        [primary, 24 + (index % 7)],
        [secondary, 12 + (index % 5)],
      ] as const) {
        await prisma.inventoryLevel.upsert({
          where: {
            variantId_warehouseId: { variantId: variant.id, warehouseId: warehouse.id },
          },
          update: {},
          create: {
            variantId: variant.id,
            warehouseId: warehouse.id,
            onHand,
            reserved: 0,
          },
        });
      }
    }
  }

  console.info(
    `Seeded ${categories.length} categories, ${brands.length} brands, ${products.length} products, 80 variants, 2 warehouses, and 6 users.`,
  );
}

try {
  await main();
} catch (error) {
  console.error("Seed failed:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
