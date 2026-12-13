import { Router } from "express";
import { parse } from "cookie";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import prisma from "../config/prisma.js";
import {
  token,
  digest,
  lifetime,
  profile,
  authenticate,
  hash,
  reset,
} from "../services/auth.service.js";
const router = Router();
const secure = process.env.NODE_ENV === "production";
const cookie = secure ? "__Host-dz" : "dz";
const options = { httpOnly: true, secure, sameSite: "lax", path: "/" };
const current = (req) => digest(parse(req.headers.cookie || "")[cookie] || "");
const email = z.string().trim().toLowerCase().max(254).email();
const password = z.string().min(8).max(128);
const credentials = z.strictObject({
  email,
  password: z.string().min(1).max(128),
});
const registration = credentials.extend({
  name: z.string().trim().min(1).max(80),
  password,
});
const invalid = (res) =>
  res
    .status(401)
    .json({
      message: "Unable to sign in. Check your details or request a reset.",
    });
async function session(req, res, user) {
  const secret = token();
  const data = await prisma.$transaction(async (tx) => {
    // A concurrent password reset must invalidate a login using the previous hash.
    await tx.session.deleteMany({
      where: {
        OR: [{ expiresAt: { lte: new Date() } }, { digest: current(req) }],
      },
    });
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${user.id} FOR UPDATE`;
    const active = await tx.user.findUniqueOrThrow({
      where: { id: user.id, passwordHash: user.passwordHash },
      select: profile,
    });
    await tx.session.create({
      data: {
        digest: digest(secret),
        userId: user.id,
        expiresAt: new Date(Date.now() + lifetime * 1000),
      },
    });
    return active;
  });
  res
    .cookie(cookie, secret, { ...options, maxAge: lifetime * 1000 })
    .json({ data });
}
export async function protect(req, res, next) {
  const record = await prisma.session.findUnique({
    where: { digest: current(req) },
    select: { expiresAt: true, user: { select: profile } },
  });
  if (!record || record.expiresAt <= new Date())
    return res.status(401).json({ message: "Sign in required" });
  req.user = record.user;
  next();
}
router.get("/me", protect, (req, res) => res.json({ data: req.user }));
router.post("/logout", async (req, res) => {
  await prisma.session.deleteMany({ where: { digest: current(req) } });
  res.clearCookie(cookie, options).sendStatus(204);
});
router.use(
  rateLimit({
    windowMs: 900000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
router.post("/signup", async (req, res) => {
  const { name, email, password } = registration.parse(req.body);
  const passwordHash = await hash(password);
  const user = await prisma.user.create({
    data: { name, email, passwordHash },
    select: { ...profile, passwordHash: true },
  });
  await session(req, res.status(201), user);
});
router.post("/login", async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await authenticate(email, password);
  if (!user) return invalid(res);
  await session(req, res, user);
});
router.post("/reset", async (req, res) => {
  const input = z
    .strictObject({ code: z.string().regex(/^[a-f0-9]{64}$/), password })
    .parse(req.body);
  await reset(input.code, input.password);
  res.sendStatus(204);
});
export default router;
