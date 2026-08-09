import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { getPrisma, isDbAvailable } from "../db.js";

const router = Router();

/** In-memory fallback when PostgreSQL is not configured */
const memoryUsers = new Map<string, any>();

const registerSchema = z.object({
  username: z.string().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/, "Username: solo lettere, numeri e _"),
  displayName: z.string().min(1).max(50),
  email: z.string().email(),
  password: z.string().min(6).max(100)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

function signToken(user: { id: string; username: string; displayName: string }) {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    console.warn("[AUTH] JWT_SECRET non impostato in produzione");
  }
  const expiresIn = (process.env.JWT_EXPIRES_IN || "7d") as string | number;
  return jwt.sign(
    { id: user.id, username: user.username, displayName: user.displayName },
    secret || "dev-secret-change-me",
    { expiresIn } as jwt.SignOptions
  );
}

function publicUser(u: any) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    avatar: u.avatar ?? null,
    bio: u.bio ?? ""
  };
}

// Seed demo accounts only in memory mode (not in production DB)
function seedMemory() {
  if (memoryUsers.size > 0) return;
  const seed = [
    { id: "demo-1", username: "sofia", displayName: "Sofia", email: "sofia@demo.invidia", password: "demo123" },
    { id: "demo-2", username: "marco", displayName: "Marco", email: "marco@demo.invidia", password: "demo123" },
    { id: "demo-3", username: "giulia", displayName: "Giulia", email: "giulia@demo.invidia", password: "demo123" }
  ];
  for (const u of seed) {
    memoryUsers.set(u.email.toLowerCase(), {
      ...u,
      email: u.email.toLowerCase(),
      passwordHash: bcrypt.hashSync(u.password, 10),
      avatar: null,
      bio: "Utente demo INVIDIA",
      onlineStatus: "online",
      lastSeen: new Date()
    });
  }
}
seedMemory();

router.post("/register", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();
    const username = data.username.toLowerCase().trim();
    const passwordHash = await bcrypt.hash(data.password, 12);

    if (isDbAvailable()) {
      const prisma = getPrisma()!;
      const existing = await prisma.user.findFirst({
        where: { OR: [{ email }, { username }] }
      });
      if (existing) {
        return res.status(400).json({ error: "Email o username già in uso" });
      }
      const user = await prisma.user.create({
        data: {
          username,
          displayName: data.displayName.trim(),
          email,
          passwordHash,
          onlineStatus: "online"
        }
      });
      const token = signToken(user);
      return res.status(201).json({ token, user: publicUser(user), storage: "postgresql" });
    }

    // Memory fallback
    if (memoryUsers.has(email) || [...memoryUsers.values()].some((u) => u.username === username)) {
      return res.status(400).json({ error: "Email o username già in uso" });
    }
    const user = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      username,
      displayName: data.displayName.trim(),
      email,
      passwordHash,
      avatar: null,
      bio: "",
      onlineStatus: "online",
      lastSeen: new Date()
    };
    memoryUsers.set(email, user);
    const token = signToken(user);
    res.status(201).json({ token, user: publicUser(user), storage: "memory" });
  } catch (err: any) {
    if (err.name === "ZodError") {
      return res.status(400).json({ error: err.errors?.[0]?.message || "Dati non validi", details: err.errors });
    }
    if (err.code === "P2002") {
      return res.status(400).json({ error: "Email o username già in uso" });
    }
    next(err);
  }
});

router.post("/login", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = loginSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();

    if (isDbAvailable()) {
      const prisma = getPrisma()!;
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !user.passwordHash || !(await bcrypt.compare(data.password, user.passwordHash))) {
        return res.status(401).json({ error: "Credenziali non valide" });
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { onlineStatus: "online", lastSeen: new Date() }
      });
      const token = signToken(user);
      return res.json({ token, user: publicUser(user), storage: "postgresql" });
    }

    const user = memoryUsers.get(email);
    if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
      return res.status(401).json({ error: "Credenziali non valide" });
    }
    user.onlineStatus = "online";
    user.lastSeen = new Date();
    const token = signToken(user);
    res.json({ token, user: publicUser(user), storage: "memory" });
  } catch (err: any) {
    if (err.name === "ZodError") return res.status(400).json({ error: "Dati non validi" });
    next(err);
  }
});

router.get("/me", async (req: any, res) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Non autenticato" });
  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET || "dev-secret-change-me") as any;

    if (isDbAvailable()) {
      const user = await getPrisma()!.user.findUnique({ where: { id: payload.id } });
      if (!user) return res.status(401).json({ error: "Utente non trovato" });
      return res.json(publicUser(user));
    }

    const user = [...memoryUsers.values()].find((u) => u.id === payload.id);
    if (!user) return res.status(401).json({ error: "Utente non trovato" });
    res.json(publicUser(user));
  } catch {
    res.status(401).json({ error: "Token non valido" });
  }
});

router.get("/status", (_req: Request, res: Response) => {
  res.json({
    storage: isDbAvailable() ? "postgresql" : "memory",
    register: true,
    login: true
  });
});

export default router;
