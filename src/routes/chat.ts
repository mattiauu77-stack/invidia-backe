import { Router, Response } from "express";
import { requireAuth } from "../middleware/errorHandler.js";
import { v4 as uuid } from "uuid";

const router = Router();

// In-memory demo store
const conversations = new Map<string, any>();
const messages = new Map<string, any[]>();

// Seed some demo conversations
function ensureDemoConvos(userId: string) {
  if ([...conversations.values()].some(c => c.members.includes(userId))) return;

  const c1 = {
    id: "conv-demo-1",
    type: "direct",
    name: null,
    members: [userId, "demo-2"],
    otherUser: { id: "demo-2", username: "marco", displayName: "Marco", onlineStatus: "online" },
    lastMessage: { content: "Ci vediamo domani?", createdAt: new Date().toISOString() },
    unread: 1
  };
  conversations.set(c1.id, c1);
  messages.set(c1.id, [
    { id: uuid(), conversationId: c1.id, senderId: "demo-2", content: "Ciao! Come stai?", type: "text", createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: uuid(), conversationId: c1.id, senderId: userId, content: "Bene grazie, tu?", type: "text", createdAt: new Date(Date.now() - 3000000).toISOString() },
    { id: uuid(), conversationId: c1.id, senderId: "demo-2", content: "Ci vediamo domani?", type: "text", createdAt: new Date().toISOString() }
  ]);
}

router.get("/conversations", requireAuth, (req: any, res: Response) => {
  ensureDemoConvos(req.user.id);
  const list = [...conversations.values()].filter(c => c.members.includes(req.user.id));
  res.json(list);
});

router.get("/conversations/:id/messages", requireAuth, (req: any, res: Response) => {
  const conv = conversations.get(req.params.id);
  if (!conv || !conv.members.includes(req.user.id)) {
    return res.status(404).json({ error: "Conversazione non trovata" });
  }
  const list = messages.get(req.params.id) || [];
  res.json(list);
});

router.post("/conversations/:id/messages", requireAuth, (req: any, res: Response) => {
  const conv = conversations.get(req.params.id);
  if (!conv || !conv.members.includes(req.user.id)) {
    return res.status(404).json({ error: "Conversazione non trovata" });
  }
  const { content, type = "text", replyToMessageId } = req.body;
  if (!content || content.length > 5000) {
    return res.status(400).json({ error: "Messaggio non valido" });
  }
  const msg = {
    id: uuid(),
    conversationId: req.params.id,
    senderId: req.user.id,
    content,
    type,
    replyToMessageId: replyToMessageId || null,
    createdAt: new Date().toISOString(),
    status: "sent"
  };
  const list = messages.get(req.params.id) || [];
  list.push(msg);
  messages.set(req.params.id, list);
  conv.lastMessage = { content, createdAt: msg.createdAt };
  res.status(201).json(msg);
});

router.post("/conversations", requireAuth, (req: any, res: Response) => {
  const { userId, name, type = "direct" } = req.body;
  const id = uuid();
  const conv = {
    id,
    type,
    name: name || null,
    members: type === "direct" ? [req.user.id, userId] : [req.user.id],
    otherUser: type === "direct" ? { id: userId, username: "user", displayName: "Utente", onlineStatus: "offline" } : null,
    lastMessage: null,
    unread: 0
  };
  conversations.set(id, conv);
  messages.set(id, []);
  res.status(201).json(conv);
});

export default router;
