import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/errorHandler.js";

const router = Router();

const demoUsers = [
  { id: "demo-1", username: "sofia", displayName: "Sofia", bio: "Utente demo", onlineStatus: "online", avatar: null },
  { id: "demo-2", username: "marco", displayName: "Marco", bio: "Appassionato di viaggi", onlineStatus: "online", avatar: null },
  { id: "demo-3", username: "giulia", displayName: "Giulia", bio: "Designer", onlineStatus: "away", avatar: null }
];

router.get("/search", requireAuth, (req: Request, res: Response) => {
  const q = String(req.query.q || "").toLowerCase();
  if (!q) {
    res.json([]);
    return;
  }
  const results = demoUsers.filter(
    (u) => u.username.includes(q) || u.displayName.toLowerCase().includes(q)
  );
  res.json(results);
});

router.get("/:username", requireAuth, (req: Request, res: Response) => {
  const user = demoUsers.find((u) => u.username === req.params.username);
  if (!user) {
    res.status(404).json({ error: "Utente non trovato" });
    return;
  }
  res.json(user);
});

export default router;
