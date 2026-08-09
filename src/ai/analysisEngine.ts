/**
 * INVIDIA Analysis Engine
 * Structured multi-step analysis with careful, non-diagnostic language.
 * Supports DEMO mode (no external API) and real AI providers.
 */

export type AttentionLevel = "green" | "yellow" | "orange" | "red";

export interface AnalysisInput {
  type: "message" | "conversation" | "situation" | "relation" | "response_check";
  text?: string;
  messages?: { author: string; content: string }[];
  context?: {
    relationshipType?: string;
    knownSince?: string;
    previousPatterns?: string[];
    userFeeling?: string;
    isRecurring?: boolean;
  };
  save?: boolean;
}

export interface ToneResult {
  tone: string;
  confidence: number;
  explanation: string;
}

export interface Signal {
  name: string;
  level: AttentionLevel;
  description: string;
  evidence?: string;
}

export interface Interpretation {
  title: string;
  description: string;
}

export interface SuggestedReply {
  style: "calma" | "diretta" | "confine";
  text: string;
}

export interface AnalysisResult {
  summary: string;
  literal: string;
  tone?: ToneResult;
  signals: Signal[];
  attentionLevel: AttentionLevel;
  interpretations: Interpretation[];
  unknowns: string[];
  practicalAdvice: string[];
  suggestedReplies: SuggestedReply[];
  relationshipScore?: Record<string, number>;
  facts: string[];
  redFlags: Signal[];
  greenFlags: Signal[];
  isDemo: boolean;
}

const DEMO_RESPONSES: Record<string, Partial<AnalysisResult>> = {
  sana: {
    summary: "La conversazione mostra uno scambio reciproco e rispettoso.",
    literal: "I messaggi esprimono supporto e interesse genuino.",
    attentionLevel: "green",
    signals: [
      { name: "Supporto", level: "green", description: "Presenza di messaggi di incoraggiamento." },
      { name: "Reciprocità", level: "green", description: "Entrambe le parti contribuiscono alla conversazione." }
    ],
    interpretations: [
      { title: "Amicizia sana", description: "Il tono e i contenuti sono compatibili con un rapporto di supporto reciproco." }
    ],
    unknowns: ["Non è possibile conoscere le intenzioni interne oltre a quanto espresso."],
    practicalAdvice: ["Continua a mantenere una comunicazione aperta.", "Apprezza e ricambia il supporto ricevuto."],
    facts: ["La persona ha espresso gioia per un successo.", "Ha fatto domande di interesse."]
  },
  competizione: {
    summary: "Alcuni passaggi possono essere compatibili con dinamiche di confronto o competizione.",
    literal: "Compare un confronto diretto tra risultati personali.",
    attentionLevel: "orange",
    signals: [
      { name: "Competizione", level: "orange", description: "Presenza di confronti tra successi." },
      { name: "Svalutazione leggera", level: "yellow", description: "Possibile minimizzazione del risultato altrui." }
    ],
    interpretations: [
      { title: "Competizione", description: "Potrebbe emergere un bisogno di affermare il proprio valore attraverso il confronto." },
      { title: "Abitudine comunicativa", description: "Potrebbe essere uno stile abituale di conversazione senza intenzione negativa." },
      { title: "Incertezza", description: "Un singolo scambio non basta a stabilire un pattern stabile." }
    ],
    unknowns: ["Non possiamo sapere se il confronto è intenzionale o automatico.", "Manca il contesto più ampio della relazione."],
    practicalAdvice: [
      "Osserva se il pattern si ripete nel tempo.",
      "Puoi rispondere riconoscendo il tuo risultato senza entrare in competizione.",
      "Se ti senti a disagio, puoi esprimere il confine in modo calmo."
    ],
    facts: ["È stato fatto un confronto esplicito tra due risultati."]
  },
  invidia: {
    summary: "Alcuni elementi possono essere compatibili con segnali di disagio di fronte a un successo, ma non permettono di affermare intenzioni certe.",
    literal: "Il messaggio contiene una formulazione che minimizza o mette in dubbio la durata di un risultato positivo.",
    attentionLevel: "orange",
    signals: [
      { name: "Minimizzazione", level: "orange", description: "Frase che riduce l'importanza o la solidità di un successo." },
      { name: "Possibile competizione", level: "yellow", description: "Il focus si sposta dal successo dell'altro." }
    ],
    interpretations: [
      { title: "Possibile disagio / invidia", description: "Il commento può riflettere difficoltà a condividere pienamente la gioia per il successo altrui." },
      { title: "Pessimismo abituale", description: "Potrebbe trattarsi di uno stile comunicativo pessimista non diretto alla persona." },
      { title: "Esperienza personale passata", description: "La persona potrebbe proiettare una propria esperienza negativa simile." }
    ],
    unknowns: [
      "Non è possibile conoscere l'intenzione reale da un singolo messaggio.",
      "Manca la storia precedente delle reazioni ai tuoi successi."
    ],
    practicalAdvice: [
      "Evita di reagire impulsivamente.",
      "Puoi osservare come reagisce in altre occasioni di successo o di difficoltà.",
      "Se il pattern si ripete, valuta di condividere meno dettagli o di impostare un confine."
    ],
    facts: ["È stato detto che il nuovo lavoro 'non durerà'."]
  },
  conflitto: {
    summary: "La conversazione presenta elementi di tensione e possibile escalation.",
    literal: "Sono presenti accuse o toni accusatori.",
    attentionLevel: "red",
    signals: [
      { name: "Conflitto", level: "red", description: "Presenza di accuse dirette o indirette." },
      { name: "Comunicazione difensiva", level: "orange", description: "Tono che può chiudere il dialogo." }
    ],
    interpretations: [
      { title: "Conflitto aperto", description: "Entrambe le parti possono sentirsi attaccate." },
      { title: "Malinteso", description: "Parte della tensione potrebbe derivare da interpretazioni diverse degli stessi fatti." }
    ],
    unknowns: ["Non conosciamo il contesto emotivo completo di entrambe le persone."],
    practicalAdvice: [
      "Se possibile, fai una pausa prima di rispondere.",
      "Concentrati sui fatti e sui bisogni invece che sulle accuse.",
      "Se la situazione è ripetuta e pesante, valuta di ridurne la frequenza."
    ],
    facts: ["Sono presenti messaggi con tono accusatorio."]
  },
  manipolazione: {
    summary: "Alcuni elementi possono ricordare dinamiche di pressione emotiva o senso di colpa.",
    literal: "Il messaggio collega un comportamento dell'utente a una conseguenza emotiva negativa per l'altra persona.",
    attentionLevel: "orange",
    signals: [
      { name: "Pressione emotiva", level: "orange", description: "Uso di formulazioni che inducono senso di colpa." },
      { name: "Vittimismo possibile", level: "yellow", description: "Presentazione di sé come vittima per ottenere una reazione." }
    ],
    interpretations: [
      { title: "Pressione comunicativa", description: "Potrebbe essere un tentativo di influenzare il comportamento attraverso l'emozione." },
      { title: "Espressione di bisogno", description: "Potrebbe essere un modo (poco abile) di esprimere un bisogno di attenzione o vicinanza." }
    ],
    unknowns: ["Non possiamo stabilire se l'intento sia consapevole o automatico."],
    practicalAdvice: [
      "Riconosci il tuo diritto a dire di no senza doverti giustificare eccessivamente.",
      "Puoi rispondere riconoscendo il sentimento ma mantenendo il confine.",
      "Osserva se il pattern si ripete."
    ],
    facts: ["Il messaggio collega un'azione dell'utente a un dolore o delusione dell'altra persona."]
  }
};

function detectDemoKey(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.includes("non durerà") || lower.includes("tanto non") || lower.includes("invidia")) return "invidia";
  if (lower.includes("molto migliore") || lower.includes("io ne ho trovato") || lower.includes("competizione")) return "competizione";
  if (lower.includes("finalmente") && lower.includes("riuscita")) return "competizione";
  if (lower.includes("colpa") || lower.includes("dopo tutto quello") || lower.includes("mi deludi")) return "manipolazione";
  if (lower.includes("sempre tu") || lower.includes("non è vero") || lower.includes("esageri")) return "conflitto";
  if (lower.includes("sono contenta") || lower.includes("bravissima") || lower.includes("supporto") || lower.includes("sono felice per te")) return "sana";
  return null;
}

function buildDemoResult(input: AnalysisInput): AnalysisResult {
  const text = input.text || (input.messages || []).map(m => m.content).join(" ");
  const key = detectDemoKey(text) || "sana";
  const base = DEMO_RESPONSES[key] || DEMO_RESPONSES.sana;

  const toneMap: Record<string, ToneResult> = {
    sana: { tone: "affettuoso / positivo", confidence: 82, explanation: "Il linguaggio è di supporto e calore." },
    competizione: { tone: "competitivo / ambiguo", confidence: 71, explanation: "Il confronto tra risultati può rendere il tono competitivo." },
    invidia: { tone: "passivo-aggressivo / ambiguo", confidence: 68, explanation: "La formulazione sembra contenere una critica indiretta." },
    conflitto: { tone: "aggressivo / difensivo", confidence: 75, explanation: "Presenza di toni accusatori." },
    manipolazione: { tone: "passivo-aggressivo / emotivo", confidence: 70, explanation: "Uso di formulazioni che possono indurre senso di colpa." }
  };

  const suggestedReplies: SuggestedReply[] = [
    {
      style: "calma",
      text: "Capisco il tuo punto di vista. Per me questo risultato è importante e preferisco tenerlo così."
    },
    {
      style: "diretta",
      text: "Preferisco che i miei risultati non vengano sminuiti. Possiamo parlare di altro se vuoi."
    },
    {
      style: "confine",
      text: "Apprezzo lo scambio, ma su questo argomento preferisco non ricevere commenti di questo tipo."
    }
  ];

  return {
    summary: base.summary || "Analisi completata.",
    literal: base.literal || "Analisi letterale del contenuto.",
    tone: toneMap[key],
    signals: base.signals || [],
    attentionLevel: base.attentionLevel || "yellow",
    interpretations: base.interpretations || [],
    unknowns: base.unknowns || ["Non possiamo conoscere le intenzioni interne dell'altra persona."],
    practicalAdvice: base.practicalAdvice || ["Osserva i pattern nel tempo.", "Proteggi i tuoi confini emotivi."],
    suggestedReplies,
    facts: base.facts || [],
    redFlags: (base.signals || []).filter(s => s.level === "orange" || s.level === "red"),
    greenFlags: (base.signals || []).filter(s => s.level === "green"),
    relationshipScore: {
      rispetto: key === "sana" ? 85 : key === "conflitto" ? 40 : 62,
      fiducia: key === "sana" ? 80 : 55,
      reciprocita: key === "sana" ? 78 : 50,
      supporto: key === "sana" ? 88 : 45,
      competizione: key === "competizione" || key === "invidia" ? 72 : 30,
      svalutazione: key === "invidia" ? 65 : 25,
      gelosia: key === "invidia" ? 55 : 20,
      manipolazione: key === "manipolazione" ? 70 : 15,
      confini: key === "sana" ? 75 : 50,
      comunicazion: key === "sana" ? 82 : 48
    },
    isDemo: true
  };
}

export async function analyze(input: AnalysisInput, apiKey?: string): Promise<AnalysisResult> {
  // Always prefer demo if no key or DEMO forced
  if (!apiKey || process.env.FORCE_DEMO === "true") {
    return buildDemoResult(input);
  }

  // Real AI path (OpenAI-compatible)
  try {
    const systemPrompt = `Sei INVIDIA, un assistente esperto di dinamiche relazionali.
REGOLE FONDAMENTALI:
- Non diagnosticare mai disturbi di personalità o patologie.
- Non affermare mai con certezza le intenzioni di una persona.
- Usa formulazioni come "può essere compatibile con", "possibile segnale", "da un singolo messaggio non è possibile esserne certi".
- Distingui sempre FATTI, INTERPRETAZIONI e CIÒ CHE NON POSSIAMO SAPERE.
- Cerca sia segnali problematici sia segnali positivi (green flags).
- Rispondi SOLO in italiano, in JSON valido con questa struttura:
{
  "summary": string,
  "literal": string,
  "tone": { "tone": string, "confidence": number, "explanation": string },
  "signals": [{ "name": string, "level": "green"|"yellow"|"orange"|"red", "description": string, "evidence"?: string }],
  "attentionLevel": "green"|"yellow"|"orange"|"red",
  "interpretations": [{ "title": string, "description": string }],
  "unknowns": string[],
  "practicalAdvice": string[],
  "suggestedReplies": [{ "style": "calma"|"diretta"|"confine", "text": string }],
  "facts": string[],
  "relationshipScore": { "rispetto": number, "fiducia": number, ... }
}`;

    const userContent = JSON.stringify(input);

    const res = await fetch(`${process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent }
        ],
        temperature: 0.4,
        response_format: { type: "json_object" }
      })
    });

    if (!res.ok) {
      console.error("AI API error", await res.text());
      return buildDemoResult(input);
    }

    const data = await res.json();
    const parsed = JSON.parse(data.choices[0].message.content);

    return {
      ...parsed,
      redFlags: (parsed.signals || []).filter((s: Signal) => s.level === "orange" || s.level === "red"),
      greenFlags: (parsed.signals || []).filter((s: Signal) => s.level === "green"),
      isDemo: false
    };
  } catch (err) {
    console.error("AI analysis failed, falling back to demo", err);
    return buildDemoResult(input);
  }
}

export function improveReply(
  original: string,
  style: "gentile" | "diretta" | "assertiva" | "diplomatica" | "breve",
  apiKey?: string
): Promise<{ improved: string; notes: string }> {
  // Demo improvements
  const improvements: Record<string, string> = {
    gentile: `Capisco il tuo punto di vista. ${original} Grazie per avermelo detto.`,
    diretta: original.replace(/forse|magari|secondo me/gi, "").trim() || original,
    assertiva: `Preferisco essere chiara: ${original}`,
    diplomatica: `Apprezzo quello che hai detto. Da parte mia, ${original.toLowerCase()}`,
    breve: original.split(/[.!?]/)[0] + "."
  };

  return Promise.resolve({
    improved: improvements[style] || original,
    notes: "Versione suggerita. Puoi modificarla prima di inviarla. (Modalità demo)"
  });
}
