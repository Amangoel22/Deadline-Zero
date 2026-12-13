import { scrypt, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import prisma from "../config/prisma.js";
const derive = promisify(scrypt);
export const token = () => randomBytes(32).toString("hex");
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export const profile = { id: true, name: true, email: true };
export const lifetime = 12 * 3600;

// Bound memory consumption even when many sign-ins arrive together.
let busy = 0;
async function key(password, salt) {
  if (busy >= 3) throw Object.assign(new Error(), { status: 429 });
  busy++;
  try {
    return await derive(password, salt, 64, {
      N: 131072,
      r: 8,
      p: 1,
      maxmem: 160 * 1024 * 1024,
    });
  } finally {
    busy--;
  }
}
export async function hash(password) {
  const salt = token();
  return "s1:" + salt + ":" + (await key(password, salt)).toString("hex");
}
export async function authenticate(email, password) {
  const row = await prisma.user.findUnique({
    where: { email },
    select: { ...profile, passwordHash: true },
  });
  const [version, salt, stored] = (row?.passwordHash || "").split(":");
  const candidate = await key(password, salt || token());
  if (
    version !== "s1" ||
    !stored ||
    stored.length !== 128 ||
    !timingSafeEqual(candidate, Buffer.from(stored, "hex"))
  )
    return null;
  return row;
}
export async function issueReset(email) {
  const code = token();
  await prisma.user.update({
    where: { email },
    data: {
      resetHash: digest(code),
      resetUntil: new Date(Date.now() + 900000),
    },
  });
  return code;
}
export async function reset(code, password) {
  const passwordHash = await hash(password);
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { resetHash: digest(code), resetUntil: { gt: new Date() } },
      data: { passwordHash, resetHash: null, resetUntil: null },
    });
    await tx.session.deleteMany({ where: { userId: user.id } });
  });
}
