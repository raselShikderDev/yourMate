mkdir -p docs
mkdir -p Backend/prisma
mkdir -p Backend/src/config
mkdir -p Backend/src/lib

cat > package.json <<'EOF'
{
  "name": "yourMate-monorepo",
  "version": "0.1.0",
  "private": true,
  "workspaces": ["Backend", "Frontend"],
  "scripts": {
    "dev:backend": "bun --filter backend dev",
    "dev:frontend": "bun --filter frontend dev",
    "build:backend": "bun --filter backend build",
    "build:frontend": "bun --filter frontend build",
    "lint": "bun --filter \"*\" lint",
    "test": "bun --filter backend test",
    "docker:up": "docker compose -f compose.dev.yml up -d",
    "docker:down": "docker compose -f compose.dev.yml down",
    "docker:logs": "docker compose -f compose.dev.yml logs -f"
  },
  "devDependencies": {
    "typescript": "^5.7.3"
  }
}
EOF

cat > tsconfig.base.json <<'EOF'
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictBindCallApply": true,
    "strictPropertyInitialization": true,
    "noImplicitThis": true,
    "alwaysStrict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true
  }
}
EOF

cat > .env.example <<'EOF'
# Root environment variables for Docker Compose and local service orchestration
POSTGRES_USER=yourMate
POSTGRES_PASSWORD=yourMate_dev_secret
POSTGRES_DB=yourMate_dev
POSTGRES_PORT=5432
REDIS_PORT=6379
EOF

cat > .gitignore <<'EOF'
node_modules/
.pnp
.pnp.js

dist/
build/
.next/
out/
coverage/
.nyc_output/
*.lcov

.env
.env.local
.env.development.local
.env.test.local
.env.production.local
*.env
!.env.example
!Backend/.env.example
!Frontend/.env.example

logs/
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*

.DS_Store
Thumbs.db
.idea/
.vscode/
*.swp
*.swo

# Commit Prisma migration files; do not ignore Backend/prisma/migrations/.
EOF

cat > compose.dev.yml <<'EOF'
services:
  postgres:
    image: postgres:16-alpine
    container_name: yourMate_postgres
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-yourMate}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-yourMate_dev_secret}
      POSTGRES_DB: ${POSTGRES_DB:-yourMate_dev}
    ports:
      - "${POSTGRES_PORT:-5432}:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-yourMate} -d ${POSTGRES_DB:-yourMate_dev}"]
      interval: 5s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    container_name: yourMate_redis
    ports:
      - "${REDIS_PORT:-6379}:6379"
    volumes:
      - redisdata:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5
    restart: unless-stopped

volumes:
  pgdata:
  redisdata:
EOF

cat > README.md <<'EOF'
# yourMate

yourMate is a single-retailer e-commerce app in a Bun workspace. The backend uses Express 5, Prisma, PostgreSQL 16, and Redis. The frontend uses Next.js App Router and fixture-backed feature services; frontend-to-backend integration is a later step.

## Workspace

- `Backend/`: API, Prisma schema, and tests.
- `Frontend/`: storefront, customer account, and staff order desk.
- `docs/`: build log and API documentation.

## Local prerequisites

Install Bun and Docker with Docker Compose. From the repository root, start PostgreSQL and Redis with `docker compose -f compose.dev.yml up -d --wait`. Copy `Backend/.env.example` to `Backend/.env`, review its local-only secrets, then run `bun install` and `bun --filter backend prisma:generate`.

Batch 1 supplies the schema and runtime foundations. It does not include a Prisma migration or runnable API server yet. Before applying migrations, verify that the database constraints and order-number sequence are present in committed migration SQL. Do not treat an unapplied SQL source file as a migration.

Commands and tests must be run locally; no verification is claimed here.
EOF

cat > docs/BUILD_LOG.md <<'EOF'
# yourMate Build Log

## Batch 1 — Workspace and backend foundations

- `package.json`: Bun workspace configuration.
- `tsconfig.base.json`: strict shared TypeScript configuration.
- `.env.example`: Compose environment template.
- `.gitignore`: dependency, output, secret, and editor exclusions; migrations remain tracked.
- `compose.dev.yml`: PostgreSQL 16 and Redis 7 with health checks.
- `README.md`: project and local setup skeleton.
- `docs/BUILD_LOG.md`: build record.
- `Backend/package.json`: backend dependencies and scripts.
- `Backend/tsconfig.json`: backend TypeScript configuration.
- `Backend/.env.example`: local API environment template.
- `Backend/prisma/schema.prisma`: complete initial data model.
- `Backend/src/config/env.ts`: Zod environment validation.
- `Backend/src/lib/logger.ts`: Pino logging.
- `Backend/src/lib/prisma.ts`: Prisma client and database readiness helper.
- `Backend/src/lib/redis.ts`: Redis client and readiness helper.
- `Backend/src/lib/errors.ts`: RFC 9457 Problem Details errors.

No commands, builds, migrations, tests, commits, or pushes were performed by this script author.
EOF

cat > Backend/package.json <<'EOF'
{
  "name": "backend",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "bun --watch src/server.ts",
    "build": "bun build src/server.ts --outdir dist --target bun",
    "start": "bun dist/server.js",
    "lint": "tsc --noEmit",
    "prisma:generate": "bunx prisma generate",
    "prisma:migrate": "bunx prisma migrate dev",
    "seed": "bun prisma/seed.ts",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@prisma/client": "^5.22.0",
    "cookie-parser": "^1.4.7",
    "cors": "^2.8.5",
    "express": "^5.0.1",
    "helmet": "^8.0.0",
    "ioredis": "^5.4.1",
    "jose": "^5.9.6",
    "pino": "^9.5.0",
    "pino-pretty": "^13.0.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/cookie-parser": "^1.4.8",
    "@types/cors": "^2.8.17",
    "@types/express": "^5.0.0",
    "@types/node": "^22.9.0",
    "@types/supertest": "^6.0.2",
    "bun-types": "^1.1.38",
    "prisma": "^5.22.0",
    "supertest": "^7.0.0",
    "typescript": "^5.7.3",
    "vitest": "^2.1.5"
  }
}
EOF

cat > Backend/tsconfig.json <<'EOF'
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": ".",
    "types": ["bun-types", "node"]
  },
  "include": ["src/**/*", "prisma/**/*", "tests/**/*"]
}
EOF

cat > Backend/.env.example <<'EOF'
NODE_ENV=development
PORT=4000

DATABASE_URL=postgresql://yourMate:yourMate_dev_secret@localhost:5432/yourMate_dev?schema=public
REDIS_URL=redis://localhost:6379

# Replace these local development secrets before any shared deployment.
JWT_SECRET=super_secret_jwt_signing_key_at_least_32_characters_long
REFRESH_SECRET=super_secret_refresh_token_hmac_key_at_least_32_chars
CSRF_SECRET=super_secret_csrf_signing_token_at_least_32_characters

# Seed passwords are read from the environment; never hard-code them in seed.ts.
SEED_CUSTOMER_PASSWORD=CustomerSecurePass123!
SEED_STAFF_PASSWORD=StaffSecurePass123!

SIMULATED_PAYMENT_MODE=auto_paid
CORS_ORIGIN=http://localhost:3000
EOF

cat > Backend/prisma/schema.prisma <<'EOF'
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  CUSTOMER
  STAFF
}

enum ProductStatus {
  DRAFT
  ACTIVE
  ARCHIVED
}

enum MovementType {
  RESERVE
  RELEASE
  COMMIT
  RESTOCK
  ADJUSTMENT
}

enum ShippingMethod {
  STANDARD
  EXPRESS
}

enum OrderStatus {
  PENDING
  CONFIRMED
  PROCESSING
  SHIPPED
  DELIVERED
  COMPLETED
  CANCELLED
}

enum PaymentStatus {
  PENDING
  PAID
  FAILED
  REFUNDED
}

enum IdempotencyState {
  IN_PROGRESS
  COMPLETED
  FAILED
}

model User {
  id              String               @id @default(uuid())
  email           String               @unique
  passwordHash    String               @map("password_hash")
  role            Role                 @default(CUSTOMER)
  firstName       String               @map("first_name")
  lastName        String               @map("last_name")
  refreshSessions RefreshSession[]
  carts           Cart[]
  addresses       Address[]
  orders          Order[]
  auditLogs       AuditLog[]
  statusHistories OrderStatusHistory[]
  createdAt       DateTime             @default(now()) @map("created_at")
  updatedAt       DateTime             @updatedAt @map("updated_at")

  @@map("users")
}

model RefreshSession {
  id        String   @id @default(uuid())
  userId    String   @map("user_id")
  tokenHash String   @unique @map("token_hash")
  familyId  String   @map("family_id")
  isRevoked Boolean  @default(false) @map("is_revoked")
  expiresAt DateTime @map("expires_at")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([familyId])
  @@map("refresh_sessions")
}

model CartSession {
  id            String   @id @default(uuid())
  cartTokenHash String   @unique @map("cart_token_hash")
  customerId    String?  @map("customer_id")
  expiresAt     DateTime @map("expires_at")
  cart          Cart?
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  @@map("cart_sessions")
}

model Cart {
  id            String       @id @default(uuid())
  cartSessionId String?      @unique @map("cart_session_id")
  userId        String?      @unique @map("user_id")
  items         CartItem[]
  cartSession   CartSession? @relation(fields: [cartSessionId], references: [id], onDelete: Cascade)
  user          User?        @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt     DateTime     @default(now()) @map("created_at")
  updatedAt     DateTime     @updatedAt @map("updated_at")

  @@map("carts")
}

model CartItem {
  id        String         @id @default(uuid())
  cartId    String         @map("cart_id")
  variantId String         @map("variant_id")
  quantity  Int
  cart      Cart           @relation(fields: [cartId], references: [id], onDelete: Cascade)
  variant   ProductVariant @relation(fields: [variantId], references: [id], onDelete: Cascade)
  createdAt DateTime       @default(now()) @map("created_at")
  updatedAt DateTime       @updatedAt @map("updated_at")

  @@unique([cartId, variantId])
  @@map("cart_items")
}

model Category {
  id          String     @id @default(uuid())
  name        String
  slug        String     @unique
  description String?
  parentId    String?    @map("parent_id")
  parent      Category?  @relation("CategoryHierarchy", fields: [parentId], references: [id], onDelete: SetNull)
  children    Category[] @relation("CategoryHierarchy")
  products    Product[]
  createdAt   DateTime   @default(now()) @map("created_at")
  updatedAt   DateTime   @updatedAt @map("updated_at")

  @@map("categories")
}

model Brand {
  id          String    @id @default(uuid())
  name        String
  slug        String    @unique
  description String?
  products    Product[]
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")

  @@map("brands")
}

model Product {
  id          String          @id @default(uuid())
  name        String
  slug        String          @unique
  description String
  status      ProductStatus   @default(DRAFT)
  categoryId  String          @map("category_id")
  brandId     String          @map("brand_id")
  category    Category        @relation(fields: [categoryId], references: [id])
  brand       Brand           @relation(fields: [brandId], references: [id])
  variants    ProductVariant[]
  createdAt   DateTime        @default(now()) @map("created_at")
  updatedAt   DateTime        @updatedAt @map("updated_at")

  @@index([status])
  @@map("products")
}

model ProductVariant {
  id              String           @id @default(uuid())
  productId       String           @map("product_id")
  sku             String           @unique
  name            String
  priceCents      Int              @map("price_cents")
  isDefault       Boolean          @default(false) @map("is_default")
  product         Product          @relation(fields: [productId], references: [id], onDelete: Cascade)
  inventoryLevels InventoryLevel[]
  orderItems      OrderItem[]
  cartItems       CartItem[]
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")

  @@map("product_variants")
}

model Warehouse {
  id              String           @id @default(uuid())
  code            String           @unique
  name            String
  address         String?
  inventoryLevels InventoryLevel[]
  createdAt       DateTime         @default(now()) @map("created_at")
  updatedAt       DateTime         @updatedAt @map("updated_at")

  @@map("warehouses")
}

model InventoryLevel {
  id          String         @id @default(uuid())
  variantId   String         @map("variant_id")
  warehouseId String         @map("warehouse_id")
  onHand      Int            @default(0) @map("on_hand")
  reserved    Int            @default(0)
  variant     ProductVariant @relation(fields: [variantId], references: [id], onDelete: Cascade)
  warehouse   Warehouse      @relation(fields: [warehouseId], references: [id], onDelete: Cascade)
  createdAt   DateTime       @default(now()) @map("created_at")
  updatedAt   DateTime       @updatedAt @map("updated_at")

  @@unique([variantId, warehouseId])
  @@map("inventory_levels")
}

model InventoryMovement {
  id            String       @id @default(uuid())
  variantId     String       @map("variant_id")
  warehouseId   String       @map("warehouse_id")
  quantity      Int
  type          MovementType
  referenceType String?      @map("reference_type")
  referenceId   String?      @map("reference_id")
  reason        String?
  createdAt     DateTime     @default(now()) @map("created_at")

  @@index([variantId])
  @@index([referenceId])
  @@map("inventory_movements")
}

model Address {
  id         String   @id @default(uuid())
  userId     String?  @map("user_id")
  fullName   String   @map("full_name")
  line1      String
  line2      String?
  city       String
  state      String
  postalCode String   @map("postal_code")
  country    String
  phone      String?
  user       User?    @relation(fields: [userId], references: [id], onDelete: SetNull)
  orders     Order[]
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  @@map("addresses")
}

model Order {
  id                String               @id @default(uuid())
  orderNumber       String               @unique @map("order_number")
  userId            String?              @map("user_id")
  guestEmail        String?              @map("guest_email")
  status            OrderStatus          @default(PENDING)
  shippingAddressId String               @map("shipping_address_id")
  shippingMethod    ShippingMethod       @default(STANDARD) @map("shipping_method")
  subtotalCents     Int                  @map("subtotal_cents")
  shippingCents     Int                  @map("shipping_cents")
  totalCents        Int                  @map("total_cents")
  user              User?                @relation(fields: [userId], references: [id], onDelete: SetNull)
  shippingAddress   Address              @relation(fields: [shippingAddressId], references: [id])
  items             OrderItem[]
  statusHistories   OrderStatusHistory[]
  paymentRecords    PaymentRecord[]
  createdAt         DateTime             @default(now()) @map("created_at")
  updatedAt         DateTime             @updatedAt @map("updated_at")

  @@index([userId])
  @@index([status])
  @@map("orders")
}

model OrderItem {
  id             String          @id @default(uuid())
  orderId        String          @map("order_id")
  variantId      String?         @map("variant_id")
  productName    String          @map("product_name")
  sku            String
  unitPriceCents Int             @map("unit_price_cents")
  quantity       Int
  totalCents     Int             @map("total_cents")
  order          Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  variant        ProductVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)
  createdAt      DateTime        @default(now()) @map("created_at")

  @@map("order_items")
}

model OrderStatusHistory {
  id              String       @id @default(uuid())
  orderId         String       @map("order_id")
  fromStatus      OrderStatus? @map("from_status")
  toStatus        OrderStatus  @map("to_status")
  changedByUserId String?      @map("changed_by_user_id")
  reason          String?      @map("reason")
  order           Order        @relation(fields: [orderId], references: [id], onDelete: Cascade)
  changedByUser   User?        @relation(fields: [changedByUserId], references: [id], onDelete: SetNull)
  createdAt       DateTime     @default(now()) @map("created_at")

  @@map("order_status_history")
}

model PaymentRecord {
  id            String        @id @default(uuid())
  orderId       String        @map("order_id")
  amountCents   Int           @map("amount_cents")
  status        PaymentStatus @default(PENDING)
  provider      String        @default("simulated")
  transactionId String?       @map("transaction_id")
  order         Order         @relation(fields: [orderId], references: [id], onDelete: Cascade)
  createdAt     DateTime      @default(now()) @map("created_at")
  updatedAt     DateTime      @updatedAt @map("updated_at")

  @@map("payment_records")
}

model IdempotencyKey {
  id             String           @id @default(uuid())
  scope          String
  key            String
  requestHash    String           @map("request_hash")
  state          IdempotencyState @default(IN_PROGRESS)
  responseStatus Int?             @map("response_status")
  responseBody   Json?            @map("response_body")
  createdAt      DateTime         @default(now()) @map("created_at")
  updatedAt      DateTime         @updatedAt @map("updated_at")

  @@unique([scope, key])
  @@map("idempotency_keys")
}

model AuditLog {
  id         String   @id @default(uuid())
  userId     String?  @map("user_id")
  action     String
  entityType String   @map("entity_type")
  entityId   String?  @map("entity_id")
  metadata   Json?
  ipAddress  String?  @map("ip_address")
  user       User?    @relation(fields: [userId], references: [id], onDelete: SetNull)
  createdAt  DateTime @default(now()) @map("created_at")

  @@map("audit_logs")
}
EOF

cat > Backend/src/config/env.ts <<'EOF'
// Backend/src/config/env.ts
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  REFRESH_SECRET: z.string().min(32, "REFRESH_SECRET must be at least 32 characters"),
  CSRF_SECRET: z.string().min(32, "CSRF_SECRET must be at least 32 characters"),
  SEED_CUSTOMER_PASSWORD: z.string().min(12),
  SEED_STAFF_PASSWORD: z.string().min(12),
  SIMULATED_PAYMENT_MODE: z.enum(["auto_paid", "auto_fail"]).default("auto_paid"),
  CORS_ORIGIN: z.string().url().default("http://localhost:3000"),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error("Invalid environment variables:", JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }
  return result.data;
}

export const env = loadEnv();
EOF

cat > Backend/src/lib/logger.ts <<'EOF'
// Backend/src/lib/logger.ts
import pino from "pino";
import { env } from "../config/env.js";

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.NODE_ENV === "production" ? "info" : "debug",
  transport: env.NODE_ENV === "development"
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:standard",
          ignore: "pid,hostname",
        },
      }
    : undefined,
});
EOF

cat > Backend/src/lib/prisma.ts <<'EOF'
// Backend/src/lib/prisma.ts
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

declare global {
  var __yourMate_prisma__: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma = globalThis.__yourMate_prisma__ ?? createPrismaClient();

if (env.NODE_ENV !== "production") {
  globalThis.__yourMate_prisma__ = prisma;
}

export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    logger.error({ err: error }, "Database health check failed");
    return false;
  }
}
EOF

cat > Backend/src/lib/redis.ts <<'EOF'
// Backend/src/lib/redis.ts
import Redis from "ioredis";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

declare global {
  var __yourMate_redis__: Redis | undefined;
}

function createRedisClient(): Redis {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy(attempts) {
      return Math.min(attempts * 50, 2000);
    },
  });

  client.on("connect", () => {
    logger.info("Connected to Redis");
  });

  client.on("error", (error) => {
    logger.warn({ err: error }, "Redis connection warning");
  });

  return client;
}

export const redis = globalThis.__yourMate_redis__ ?? createRedisClient();

if (env.NODE_ENV !== "production") {
  globalThis.__yourMate_redis__ = redis;
}

export async function checkRedisConnection(): Promise<boolean> {
  try {
    return (await redis.ping()) === "PONG";
  } catch (error) {
    logger.warn({ err: error }, "Redis health check failed");
    return false;
  }
}
EOF

cat > Backend/src/lib/errors.ts <<'EOF'
// Backend/src/lib/errors.ts
export interface FieldError {
  field: string;
  message: string;
}

/** RFC 9457 Problem Details response error. */
export class ProblemError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string;
  readonly type: string;
  readonly invalidParams?: FieldError[];
  readonly extensions?: Record<string, unknown>;

  constructor(params: {
    status: number;
    title: string;
    detail: string;
    type?: string;
    invalidParams?: FieldError[];
    extensions?: Record<string, unknown>;
  }) {
    super(params.detail);
    this.name = "ProblemError";
    this.status = params.status;
    this.title = params.title;
    this.detail = params.detail;
    this.type = params.type ?? "about:blank";
    this.invalidParams = params.invalidParams;
    this.extensions = params.extensions;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  toJSON(instanceUri?: string) {
    return {
      type: this.type,
      title: this.title,
      status: this.status,
      detail: this.detail,
      ...(instanceUri ? { instance: instanceUri } : {}),
      ...(this.invalidParams ? { invalid_params: this.invalidParams } : {}),
      ...(this.extensions ? this.extensions : {}),
    };
  }
}

export class ValidationError extends ProblemError {
  constructor(
    invalidParams: FieldError[],
    detail = "One or more request parameters failed validation",
  ) {
    super({
      status: 422,
      title: "Unprocessable Content",
      detail,
      type: "https://yourMate.dev/errors/validation-failed",
      invalidParams,
    });
    this.name = "ValidationError";
  }
}

export class UnauthorizedError extends ProblemError {
  constructor(detail = "Authentication required or credentials invalid") {
    super({
      status: 401,
      title: "Unauthorized",
      detail,
      type: "https://yourMate.dev/errors/unauthorized",
    });
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends ProblemError {
  constructor(detail = "You do not have permission to access this resource") {
    super({
      status: 403,
      title: "Forbidden",
      detail,
      type: "https://yourMate.dev/errors/forbidden",
    });
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends ProblemError {
  constructor(detail = "The requested resource was not found") {
    super({
      status: 404,
      title: "Not Found",
      detail,
      type: "https://yourMate.dev/errors/not-found",
    });
    this.name = "NotFoundError";
  }
}

export class ConflictError extends ProblemError {
  constructor(detail: string, extensions?: Record<string, unknown>) {
    super({
      status: 409,
      title: "Conflict",
      detail,
      type: "https://yourMate.dev/errors/conflict",
      extensions,
    });
    this.name = "ConflictError";
  }
}

export class InternalServerError extends ProblemError {
  constructor(detail = "An unexpected error occurred while processing the request") {
    super({
      status: 500,
      title: "Internal Server Error",
      detail,
      type: "https://yourMate.dev/errors/internal-server-error",
    });
    this.name = "InternalServerError";
  }
}
EOF