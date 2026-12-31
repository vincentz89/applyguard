import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Load Next.js .env.local first, then fallback to .env for Prisma CLI commands
config({ path: ".env.local" });
config({ path: ".env" });

// Prisma 7 CLI configuration (uses DIRECT_URL for Neon migrations/db push, falls back to DATABASE_URL)
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? env("DATABASE_URL"),
  },
});