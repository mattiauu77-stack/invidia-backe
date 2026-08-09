import { PrismaClient } from "@prisma/client";

let prisma: PrismaClient | null = null;
let dbAvailable = false;

export function getPrisma(): PrismaClient | null {
  return prisma;
}

export function isDbAvailable(): boolean {
  return dbAvailable;
}

export async function initDb(): Promise<void> {
  const url = process.env.DATABASE_URL?.trim();

  if (!url) {
    console.log("[DB] DATABASE_URL non impostata — auth in-memory attiva");
    return;
  }

  try {
    prisma = new PrismaClient();
    await prisma.$connect();
    dbAvailable = true;
    console.log("[DB] PostgreSQL connesso");
  } catch (err) {
    console.error("[DB] Connessione fallita, fallback in-memory:", err);
    prisma = null;
    dbAvailable = false;
  }
}
