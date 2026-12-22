import "dotenv/config";
import type { Config } from "drizzle-kit";

/**
 * drizzle-kit lee DATABASE_URL del archivo .env (local) o del entorno.
 * Así puedes crear las tablas en Neon con:
 *   DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require" npx drizzle-kit push
 */
const url = process.env.DATABASE_URL;

if (!url) {
  throw new Error(
    "DATABASE_URL no está definida. Créala en .env o expórtala en la terminal.",
  );
}

export default {
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url, ssl: "prefer" },
} satisfies Config;
