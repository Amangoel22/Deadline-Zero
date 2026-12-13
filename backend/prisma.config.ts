import "dotenv/config";
import { defineConfig } from "prisma/config";
import { supabaseAdapter } from "./src/config/pooler.js";

const adapter = supabaseAdapter(process.env.DATABASE_URL, true);
export default defineConfig({
  schema: "prisma/schema.prisma",
  ...(adapter
    ? {
        experimental: { adapter: true },
        engine: "js" as const,
        adapter: async () => adapter,
      }
    : {}),
});
