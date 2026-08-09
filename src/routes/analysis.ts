import { Router, Response, NextFunction } from "express";
import { z } from "zod";
import { analyze, improveReply } from "../ai/analysisEngine.js";
import { requireAuth } from "../middleware/errorHandler.js";

const router = Router();

// In-memory history for demo
const analysisHistory = new Map<string, any[]>();

const analyzeSchema = z.object({
  type: z.enum(["message", "conversation", "situation", "relation", "response_check"]),
  text: z.string().max(15000).optional(),
  messages: z.array(z.object({ author: z.string(), content: z.string() })).optional(),
  context: z.record(z.any()).optional(),
  save: z.boolean().optional(),
  relationshipName: z.string().optional()
});

router.post("/", requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const data = analyzeSchema.parse(req.body);

    if (!data.text && (!data.messages || data.messages.length === 0)) {
      return res.status(400).json({ error: "Inserisci un testo o dei messaggi da analizzare" });
    }

    // Basic prompt injection / length guard
    const combined = (data.text || "") + (data.messages || []).map(m => m.content).join("");
    if (combined.length > 15000) {
      return res.status(400).json({ error: "Testo troppo lungo (max 15000 caratteri)" });
    }

    const result = await analyze(
      {
        type: data.type,
        text: data.text,
        messages: data.messages,
        context: data.context
      },
      process.env.OPENAI_API_KEY
    );

    if (data.save !== false) {
      const userId = req.user.id;
      const list = analysisHistory.get(userId) || [];
      list.unshift({
        id: `an-${Date.now()}`,
        type: data.type,
        relationshipName: data.relationshipName || "Senza nome",
        inputPreview: (data.text || data.messages?.[0]?.content || "").slice(0, 120),
        result,
        createdAt: new Date().toISOString()
      });
      if (list.length > 50) list.pop();
      analysisHistory.set(userId, list);
    }

    res.json(result);
  } catch (err: any) {
    if (err.name === "ZodError") return res.status(400).json({ error: "Dati non validi", details: err.errors });
    next(err);
  }
});

router.get("/history", requireAuth, (req: any, res: Response) => {
  const list = analysisHistory.get(req.user.id) || [];
  res.json(list);
});

router.delete("/history/:id", requireAuth, (req: any, res: Response) => {
  const list = analysisHistory.get(req.user.id) || [];
  const filtered = list.filter((a: any) => a.id !== req.params.id);
  analysisHistory.set(req.user.id, filtered);
  res.json({ ok: true });
});

router.delete("/history", requireAuth, (req: any, res: Response) => {
  analysisHistory.set(req.user.id, []);
  res.json({ ok: true });
});

router.post("/improve-reply", requireAuth, async (req: any, res: Response, next: NextFunction) => {
  try {
    const schema = z.object({
      text: z.string().min(1).max(2000),
      style: z.enum(["gentile", "diretta", "assertiva", "diplomatica", "breve"])
    });
    const data = schema.parse(req.body);
    const result = await improveReply(data.text, data.style, process.env.OPENAI_API_KEY);
    res.json(result);
  } catch (err: any) {
    if (err.name === "ZodError") return res.status(400).json({ error: "Dati non validi" });
    next(err);
  }
});

// Demo examples endpoint
router.get("/demo-examples", (_req: any, res: Response) => {
  res.json([
    {
      id: "1",
      title: "Amicizia sana",
      type: "message",
      text: "Sono contentissima per il tuo nuovo lavoro! Meriti tutto il successo del mondo. Quando ci vediamo mi racconti tutto?"
    },
    {
      id: "2",
      title: "Possibile competizione",
      type: "message",
      text: "Tu hai trovato lavoro? Io ne ho trovato uno molto migliore, con uno stipendio doppio."
    },
    {
      id: "3",
      title: "Possibile minimizzazione",
      type: "message",
      text: "Hai trovato un nuovo lavoro? Tanto non durerà, vedrai."
    },
    {
      id: "4",
      title: "Conflitto",
      type: "conversation",
      messages: [
        { author: "Tu", content: "Ieri mi hai detto che saresti venuta e poi non sei arrivata." },
        { author: "Lei", content: "Sempre tu a fare le vittime. Esageri sempre tutto." }
      ]
    },
    {
      id: "5",
      title: "Comunicazione con pressione",
      type: "message",
      text: "Dopo tutto quello che ho fatto per te, mi deludi così. Se mi importasse davvero non mi tratteresti in questo modo."
    }
  ]);
});

export default router;
