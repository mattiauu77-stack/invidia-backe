import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

import authRoutes from "./routes/auth.js";
import analysisRoutes from "./routes/analysis.js";
import chatRoutes from "./routes/chat.js";
import userRoutes from "./routes/users.js";
import { setupSocket } from "./services/socket.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { initDb, isDbAvailable } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);

function getAllowedOrigins(): string[] | boolean {
  const raw = process.env.FRONTEND_URL || process.env.CORS_ORIGIN || "http://localhost:5173";
  const list = raw.split(",").map((s) => s.trim()).filter(Boolean);
  if (list.includes("*")) return true;
  // Always allow common local dev
  const set = new Set(list);
  set.add("http://localhost:5173");
  set.add("http://127.0.0.1:5173");
  return [...set];
}

const allowedOrigins = getAllowedOrigins();

const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true
  }
});

setupSocket(io);

app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (allowedOrigins === true) return cb(null, true);
      if (Array.isArray(allowedOrigins) && allowedOrigins.includes(origin)) return cb(null, true);
      // Allow Netlify preview/production hosts
      if (origin.endsWith(".netlify.app")) {
        return cb(null, true);
      }
      console.warn("[CORS] blocked origin:", origin);
      return cb(null, false);
    },
    credentials: true
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Troppe richieste, riprova tra poco" }
});
app.use("/api/", limiter);

const uploadsDir = path.join(__dirname, "../uploads");
try { fs.mkdirSync(uploadsDir, { recursive: true }); } catch { /* ignore */ }
app.use("/uploads", express.static(uploadsDir));

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "INVIDIA",
    version: "1.1.0",
    database: isDbAvailable() ? "postgresql" : "memory",
    demoMode: !process.env.OPENAI_API_KEY,
    timestamp: new Date().toISOString()
  });
});

app.get("/", (_req, res) => {
  res.json({ name: "INVIDIA API", health: "/api/health", status: "running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/analysis", analysisRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/users", userRoutes);

app.use(errorHandler);

const PORT = Number(process.env.PORT) || 3001;

initDb().then(() => {
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`INVIDIA backend on port ${PORT}`);
    console.log(`Database: ${isDbAvailable() ? "PostgreSQL" : "memory"}`);
    console.log(`AI demo mode: ${!process.env.OPENAI_API_KEY}`);
    console.log(`CORS: ${JSON.stringify(allowedOrigins)}`);
  });
});
