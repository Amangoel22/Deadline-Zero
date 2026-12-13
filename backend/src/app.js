import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import auth, { protect } from "./routes/auth.routes.js";
import api from "./routes/api.js";
const app = express();
const production = process.env.NODE_ENV === "production";
const origin =
  process.env.APP_ORIGIN || (!production && "http://localhost:3000");
if (
  !origin ||
  new URL(origin).origin !== origin ||
  (production && !origin.startsWith("https://"))
)
  throw Error("Set APP_ORIGIN to the HTTPS web origin");
app.use(helmet());
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    (req.headers.origin && req.headers.origin !== origin) ||
    (!["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.get("X-Deadline-Zero") !== "1")
  )
    return res.sendStatus(403);
  next();
});
app.use(
  cors({
    origin,
    credentials: true,
    allowedHeaders: ["Content-Type", "X-Deadline-Zero"],
  }),
);
const serveWeb = process.env.SERVE_WEB === "true";
app.get(serveWeb ? "/health" : "/", (req, res) => res.json({ success: true }));
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 180,
    legacyHeaders: false,
    standardHeaders: true,
  }),
  express.json({ limit: "32kb", inflate: false }),
);
app.use("/api/auth", auth);
app.use("/api", protect, api);
if (serveWeb) {
  const dist = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
  app.use(express.static(dist));
  app.get(/^\/(?!api(?:\/|$)).*/, (req, res, next) => {
    if (!req.accepts("html")) return next();
    res.sendFile("index.html", { root: dist });
  });
}
app.use((req, res) => res.status(404).json({ message: "Not found" }));
app.use((err, req, res, _next) => {
  const status =
    err instanceof ZodError
      ? 400
      : { P2025: 404, P2002: 409, P2003: 409, P2034: 409 }[err.code] ||
        ([400, 413, 415, 429].includes(err.status) ? err.status : 500);
  if (status === 500) console.error("Request failed", req.method, err.name);
  res.status(status).json({
    message:
      {
        400: "Invalid input",
        404: "Not found or expired",
        409: "Conflict. Refresh and try again.",
        413: "Request too large",
        415: "Unsupported format",
        429: "Try again later",
      }[status] || "Request failed",
  });
});
export default app;
