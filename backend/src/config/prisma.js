import { supabaseAdapter } from "./pooler.js";
import { PrismaClient } from "@prisma/client";

// Require verified TLS on remote connections without rewriting local secrets.
export function connection(value) {
  if (!value) return undefined;
  const url = new URL(value);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    process.env.NODE_ENV === "production"
  ) {
    url.searchParams.set("sslmode", "require");
    url.searchParams.set("sslaccept", "strict");
  }
  return url.href;
}
const datasourceUrl = connection(process.env.DATABASE_URL);
const adapter = supabaseAdapter(datasourceUrl);
export default new PrismaClient({
  ...(adapter ? { adapter } : datasourceUrl ? { datasourceUrl } : {}),
  omit: { user: { passwordHash: true, resetHash: true, resetUntil: true } },
});
