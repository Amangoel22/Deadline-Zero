import "dotenv/config";
import { issueReset } from "./services/auth.service.js";
import prisma from "./config/prisma.js";
try {
  if (!process.argv[2] || !process.stdout.isTTY) throw Error();
  console.log(
    "Single-use reset code (15 minutes):",
    await issueReset(process.argv[2].trim().toLowerCase()),
  );
} catch {
  console.error(
    "Reset failed. Check the account and run in a private terminal.",
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
