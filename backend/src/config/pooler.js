import { readFileSync } from "node:fs";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

// Prisma's native TLS stack on macOS can reject the Supabase pooler CA.
// Use the same verified Node TLS settings for the application and migration CLI.
export function supabaseAdapter(value, migrations = false) {
  if (!value) return undefined;
  const url = new URL(value);
  if (!url.hostname.endsWith(".pooler.supabase.com")) return undefined;
  const schema = url.searchParams.get("schema") || "public";
  // pg connection-string SSL parameters would replace our explicit TLS policy.
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith("ssl") || key === "schema") url.searchParams.delete(key);
  }
  const config = {
    connectionString: url.href,
    connectionTimeoutMillis: 15000,
    ssl: {
      ca: readFileSync(new URL("./supabase-root-2021.crt", import.meta.url)),
      servername: url.hostname,
      rejectUnauthorized: true,
    },
  };
  if (!migrations) return new PrismaPg(config, { schema });
  return new PrismaPg(new MigrationPool(config), {
    schema,
    disposeExternalPool: true,
  });
}

// Prisma 6's JS migration engine queries pg_catalog identifiers. pg returns
// them as strings but the adapter only recognizes the text type for them.
class MigrationPool extends pg.Pool {
  async query(...args) {
    const result = await super.query(...args);
    for (const field of result.fields ?? []) {
      if (field.dataTypeID === 19) field.dataTypeID = 25; // name -> text
    }
    return result;
  }
}
