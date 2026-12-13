import { test } from "node:test";
import assert from "node:assert/strict";
import { hash, digest, token } from "../src/services/auth.service.js";
import { connection } from "../src/config/prisma.js";

test("passwords are independently salted and never stored verbatim", async () => {
  const value = "synthetic value for testing";
  const a = await hash(value);
  const b = await hash(value);
  assert.match(a, /^s1:[0-9a-f]{64}:[0-9a-f]{128}$/);
  assert.notEqual(a, b);
  assert.equal(a.includes(value), false);
});
test("session identifiers are random and stored only as digests", () => {
  const first = token();
  assert.match(first, /^[0-9a-f]{64}$/);
  assert.notEqual(first, token());
  assert.notEqual(first, digest(first));
});
test("remote database connections require verified TLS", () => {
  const parsed = new URL(
    connection(
      "postgresql://example.invalid/test?sslmode=disable&sslaccept=accept_invalid_certs&connection_limit=3",
    ),
  );
  assert.equal(parsed.searchParams.get("sslmode"), "require");
  assert.equal(parsed.searchParams.get("sslaccept"), "strict");
  assert.equal(parsed.searchParams.get("connection_limit"), "3");
});

test("Supabase pooler selects verified TLS for both app and CLI", async () => {
  const { supabaseAdapter } = await import("../src/config/pooler.js");
  assert.equal(supabaseAdapter("postgresql://localhost/local"), undefined);
  const host = "test.pooler.supabase.com";
  for (const migrations of [false, true]) {
    const factory = supabaseAdapter(
      "postgresql://" + host + "/postgres?sslmode=disable",
      migrations,
    );
    const adapter = await factory.connect();
    try {
      const options = adapter.underlyingDriver().options;
      assert.equal(options.ssl.rejectUnauthorized, true);
      assert.equal(options.ssl.servername, host);
      assert.ok(options.ssl.ca.length > 0);
      assert.equal(
        new URL(options.connectionString).searchParams.has("sslmode"),
        false,
      );
    } finally {
      await adapter.dispose();
    }
  }
});
