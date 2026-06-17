import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "50mb" }));

// Middleware to normalize deprecated OpenRouter model names
app.use((req, res, next) => {
  if (req.body && typeof req.body === "object") {
    if (req.body.model === "meta-llama/llama-3-8b-instruct:free") {
      req.body.model = "meta-llama/llama-3-8b-instruct";
    }
  }
  next();
});

const PORT = process.env.PORT || 3000;

// List of high-quality predefined models
const PREDEFINED_MODELS = {
  gemini: [
    { id: "gemini-1.5-flash", name: "Gemini 1.5 Flash (Fast)" },
    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro (Complex Reasoning)" }
  ],
  openrouter: [
    { id: "meta-llama/llama-3-8b-instruct", name: "Llama 3 8B Instruct" },
    { id: "meta-llama/llama-3-70b-instruct", name: "Llama 3 70B Instruct" },
    { id: "gryphe/mythomax-l2-13b", name: "MythoMax 13B (Excellent for Creative Prose)" },
    { id: "mistralai/mistral-7b-instruct", name: "Mistral 7B Instruct" }
  ],
  ollama: [
    { id: "llama3", name: "Llama 3 (Ollama Default)" },
    { id: "mistral", name: "Mistral (Ollama Default)" },
    { id: "phi3", name: "Phi 3 (Ollama Default)" },
    { id: "gemma2", name: "Gemma 2 (Ollama Default)" }
  ]
};

// Test custom keys / connectivity
app.post("/api/test-key", async (req, res) => {
  const { provider, apiKey, ollamaUrl } = req.body;

  try {
    if (provider === "gemini") {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) {
        return res.status(400).json({ success: false, error: "Missing Gemini API Key." });
      }
      
      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          }
        }
      });

      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: "Respond only with the word 'OK'.",
      });

      if (response && response.text) {
        return res.json({ success: true, message: `Connected to Gemini! Response: ${response.text.trim()}` });
      } else {
        return res.status(400).json({ success: false, error: "Empty response from Gemini." });
      }
    } 
    
    else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) {
        return res.status(400).json({ success: false, error: "Missing OpenRouter API Key." });
      }

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": req.headers.referer || "http://localhost:3000",
          "X-Title": "The Crumb Trail Mystery Generator"
        },
        body: JSON.stringify({
          model: "meta-llama/llama-3-8b-instruct",
          messages: [{ role: "user", content: "Respond with the word OK." }],
          max_tokens: 10
        })
      });

      const data = await response.json();
      if (response.ok) {
        return res.json({ success: true, message: `Connected to OpenRouter! Response: ${data.choices[0].message.content.trim()}` });
      } else {
        return res.status(400).json({ success: false, error: data.error?.message || "OpenRouter connection failed." });
      }
    }

    else if (provider === "ollama") {
      const url = (ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
      const response = await fetch(`${url}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "llama3",
          prompt: "Respond with the word OK.",
          stream: false
        }),
        signal: AbortSignal.timeout(5000)
      });

      if (response.ok) {
        const data = await response.json();
        return res.json({ success: true, message: `Connected to Ollama! Response: ${data.response.trim()}` });
      } else {
        return res.status(400).json({ success: false, error: "Ollama connection failed." });
      }
    }
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Connection test failed." });
  }
});

// GET endpoint to prefetch available model lists
app.get("/api/models", async (req, res) => {
  const ollamaUrl = req.query.ollamaUrl as string || "http://localhost:11434";
  const openRouterKey = req.query.openRouterKey as string;
  let activeOllamaModels = [...PREDEFINED_MODELS.ollama];
  let activeOpenRouterModels = [...PREDEFINED_MODELS.openrouter];

  // Try fetching Ollama models
  try {
    const formattedUrl = ollamaUrl.replace(/\/$/, "");
    const response = await fetch(`${formattedUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (response.ok) {
      const data = await response.json();
      if (data.models && data.models.length > 0) {
        activeOllamaModels = data.models.map((m: any) => ({
          id: m.name,
          name: `${m.name} (Local Install)`
        }));
      }
    }
  } catch (e) {}

  // Try fetching OpenRouter models if key is provided
  const orKey = openRouterKey || process.env.OPENROUTER_API_KEY;
  if (orKey) {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/models", {
        headers: {
          "Authorization": `Bearer ${orKey}`,
          "HTTP-Referer": req.headers.referer || "http://localhost:3000",
          "X-Title": "The Crumb Trail"
        }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.data && data.data.length > 0) {
          const fetchedModels = data.data.map((m: any) => ({
            id: m.id,
            name: m.name
          }));
          const seenIds = new Set(activeOpenRouterModels.map(m => m.id));
          activeOpenRouterModels = [
            ...activeOpenRouterModels,
            ...fetchedModels.filter((m: any) => !seenIds.has(m.id))
          ];
        }
      }
    } catch (e) {
      console.error("OpenRouter models fetch failed", e);
    }
  }

  res.json({
    gemini: PREDEFINED_MODELS.gemini,
    openrouter: activeOpenRouterModels,
    ollama: activeOllamaModels
  });
});

// Post action for generating 3 random high-concept mystery theme ideas
app.post("/api/generate-ideas", async (req, res) => {
  const { provider, apiKey, model, ollamaUrl, promptAddition } = req.body;
  
  const defaultOfflineIdeas = [
    "A prominent high school gamer disappears mid-stream, leaving an encrypted audio message hidden within his custom game levels.",
    "Three teenagers track a rogue surveillance drone that lands at midnight inside an abandoned suburban corporate testing facility.",
    "An anonymous smartphone drop on campus contains geo-fenced voice logs implicating the student council president in a regional bank heist."
  ];

  const systemInstructions = `You are a creative brainstorming partner for modern mystery thrillers.
Generate exactly 3 extremely engaging, high-concept, contemporary mystery campaign theme ideas setup for late-teen or young adult audiences.
Each idea should feel realistic but highly high-stakes, incorporating tech-enabled clues, modern digital platforms (like Snapmap, Discord, geofencing, drone telemetry, or spoofed locations), and a slow-burning conspiracy feel.

Keep each concept concise—around 2 sentences max. Focus on high tension and the "crumb trail" digital footprints aspect.

${promptAddition ? `Integrate these custom themes or keywords or criteria: "${promptAddition}"` : ""}

You MUST return strictly a valid JSON array of strings containing exactly 3 ideas. No chat conversational talk, no markdown. Example format:
["Idea 1", "Idea 2", "Idea 3"]`;

  try {
    let resultText = "";

    if (provider === "gemini") {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) throw new Error("Missing Gemini Key");
      const ai = new GoogleGenAI({ apiKey: key });
      const response = await ai.models.generateContent({ model: model || "gemini-1.5-flash", contents: systemInstructions });
      resultText = response.text;
    } else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) throw new Error("Missing OpenRouter Key");
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": req.headers.referer || "http://localhost:3000",
          "X-Title": "The Crumb Trail"
        },
        body: JSON.stringify({
          model: model || "meta-llama/llama-3-8b-instruct",
          messages: [{ role: "user", content: systemInstructions }],
          response_format: { type: "json_object" }
        })
      });
      const data = await response.json();
      resultText = data.choices[0].message.content;
    } else if (provider === "ollama") {
       const url = (ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
       const response = await fetch(`${url}/api/generate`, {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
           model: model || "llama3",
           prompt: systemInstructions,
           format: "json",
           stream: false
         })
       });
       const data = await response.json();
       resultText = data.response;
    }

    const ideas = JSON.parse(resultText.substring(resultText.indexOf("["), resultText.lastIndexOf("]") + 1));
    res.json({ success: true, ideas });
  } catch (error) {
    res.json({ success: false, ideas: defaultOfflineIdeas });
  }
});

app.post("/api/architect-series", async (req, res) => {
  const { theme, provider, apiKey, model, ollamaUrl, temperature } = req.body;

  if (!theme) {
    return res.status(400).json({ error: "A mystery theme or seed idea is required to architect a series." });
  }

  const prompt = `You are an expert crime thriller showrunner and narrative architect.
Your goal is to take a core mystery theme and expand it into a detailed, logically sound 10-episode series outline.

**CORE MYSTERY THEME:** "${theme}"

**Architecting Requirements:**
1. Create exactly 10 episodes.
2. For each episode, provide:
   - "episodeNumber": (1-10)
   - "title": A compelling, short title.
   - "plotSummary": A 2-sentence summary of what happens.
   - "crumbs": An array of 1-2 specific "clues" or digital footprints found in this episode.
   - "techElement": A specific piece of forensic or modern tech used (e.g., "Drone Telemetry", "Signal Triangulation", "Encrypted Partition").
   - "characterFocus": The specific character perspective we follow this episode.

3. The series must have a "slow-burn" feel, with clues that interconnect.
4. Ensure the technology feels authentic and contemporary.

**FORMATTING:**
Return ONLY a valid JSON array of objects. No conversational text.
Example:
[
  {
    "episodeNumber": 1,
    "title": "The Ghost in the Stream",
    "plotSummary": "After a high-profile gamer vanishes, his sister finds a hidden drive. The digital trail begins with a spoofed IP.",
    "crumbs": ["Hidden USB Drive", "Spoofed IP Log"],
    "techElement": "Packet Sniffer",
    "characterFocus": "Maya (Sister)"
  },
  ...
]`;

  try {
    let resultText = "";

    if (provider === "gemini") {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) return res.status(400).json({ error: "Missing Gemini API Key." });
      const ai = new GoogleGenAI({ apiKey: key });
      const response = await ai.models.generateContent({ model: model || "gemini-1.5-flash", contents: prompt });
      resultText = response.text;
    } 
    
    else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) return res.status(400).json({ error: "Missing OpenRouter API Key." });

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": req.headers.referer || "http://localhost:3000",
          "X-Title": "The Crumb Trail"
        },
        body: JSON.stringify({
          model: model || "meta-llama/llama-3-8b-instruct",
          messages: [{ role: "user", content: prompt }],
          temperature: temperature || 0.7
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || response.statusText);
      resultText = data?.choices?.[0]?.message?.content || "";
    } 
    
    else if (provider === "ollama") {
      const url = (ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
      const response = await fetch(`${url}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: model || "llama3",
          prompt: prompt,
          format: "json",
          options: { temperature: temperature || 0.7 },
          stream: false
        })
      });

      if (!response.ok) throw new Error(`Ollama returned status ${response.status}`);
      const data = await response.json();
      resultText = data?.response || "";
    }

    const outline = JSON.parse(resultText.substring(resultText.indexOf("["), resultText.lastIndexOf("]") + 1));
    res.json({ success: true, outline });
  } catch (error: any) {
    console.error("Architecting Error:", error);
    res.status(500).json({ error: error.message || "Failed to architect the mystery series outline." });
  }
});

// Detailed Episode Prose Generation API
app.post("/api/generate-episode-script", async (req, res) => {
  const { 
    theme, 
    provider, 
    apiKey, 
    model, 
    ollamaUrl, 
    temperature,
    episodeNumber,
    episodePlotSummary,
    techElement,
    crumbs,
    characterFocus,
    fullOutline
  } = req.body;

  const prompt = `You are a world-class narrative writer for high-suspense thriller podcasts.
We are writing Episode ${episodeNumber} for the series "${theme}".

**Series Arc Outline:** ${JSON.stringify(fullOutline)}

**Specific Episode Focus:**
- Current Episode: Episode ${episodeNumber}
- Current Plot Point: "${episodePlotSummary}"
- Active Tech Element to weave into plot: "${techElement}"
- Current Character Focus / Perspective: "${characterFocus}"
- Current Target Crumbs to plant: ${JSON.stringify(crumbs)}

**Strict Instructions for Script Generation:**

1. **Length Constraint (CRITICAL):**
   - The generated narrative MUST be extremely detailed, slow-burning, and verbose.
   - You must aim for over 3,000 words. Keep writing exhaustively to reach around 18,000 to 20,000 characters (including spaces) in length.
   - Do NOT rush the narrative sequence. Expand deep scene descriptions: describe the cold drizzle on pavement, the fluorescent hum of server fans, micro-expressions of sweat, nervous twitches in hands, notifications blinking in the dark, footsteps fading down hollow stairwells, or the scent of damp moss on concrete tunnels.
   - Include long psychological reflections, inner monologues, and slow-moving scenes.

2. **Format Constraints (ABSOLUTE):**
   - Output PURE continuous narrative text ONLY.
   - NO titles, subtitles, headings, act breaks, or chapter markups.
   - NO script labels or speaker identifiers (e.g. do NOT write "ALEX: I don't know").
   - NO sound effects cue text (do NOT write "[phone buzzes]", "[wind blowing]" or "SFX: Footsteps").
   - NO meta-commentary, notes, or intros (do NOT say "Here is your script...").
   - Just return flowing literary-prose paragraphs separated by double-newlines.

3. **Style & Voice:**
   - Tone: Deep suspense, tense, observational, and modern. High emotional stakes.
   - Vocabulary: Intellectual yet contemporary. Authentic late-teen (ages 16-19) communication, slang, Snapmap/Discord/Reddit references blended into high tense thriller pacing.
   - Plant the crumbs: Introduce details of the clues subtly so they raise haunting questions without immediate tidy answers. Let the character focus POV reflect extreme suspicion and unreliable observations.
   - Ending: Stop the narrative block on a dramatic revelation, discovery, or realization that leaves a hanging question. Do NOT resolve the wider mystery.

Begin the continuous narrative story blocks immediately:`;

  try {
    let resultText = "";

    if (provider === "gemini") {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) return res.status(400).json({ error: "Missing Gemini API Key." });
      const ai = new GoogleGenAI({ apiKey: key });
      const response = await ai.models.generateContent({ model: model || "gemini-1.5-flash", contents: prompt });
      resultText = response.text;
    } 
    
    else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) return res.status(400).json({ error: "Missing OpenRouter API Key." });

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": req.headers.referer || "http://localhost:3000",
          "X-Title": "The Crumb Trail"
        },
        body: JSON.stringify({
          model: model || "meta-llama/llama-3-8b-instruct",
          messages: [{ role: "user", content: prompt }],
          temperature: temperature || 0.85
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || response.statusText);
      resultText = data?.choices?.[0]?.message?.content || "";
    } 
    
    else if (provider === "ollama") {
      const url = (ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
      const response = await fetch(`${url}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: model || "llama3",
          prompt: prompt,
          options: { temperature: temperature || 0.85 },
          stream: false
        })
      });

      if (!response.ok) throw new Error(`Ollama returned status ${response.status}`);
      const data = await response.json();
      resultText = data?.response || "";
    }

    res.json({ success: true, script: resultText.trim() });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to generate episode script." });
  }
});

app.post("/api/expand-script", async (req, res) => {
  const { currentScript, theme, provider, apiKey, model, ollamaUrl, temperature, episodeNumber } = req.body;

  const prompt = `You are a professional mystery thriller podcast editor. We have generated an initial script block for Episode ${episodeNumber} of "${theme}", but it is too short.
Expand and enrich the descriptions, internal dialogue, and atmosphere of this script.
Return ONLY the fully expanded story text.

---
${currentScript}
---

Begin expanded narrative:`;

  try {
    let resultText = "";
    if (provider === "gemini") {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) return res.status(400).json({ error: "Missing Gemini Key" });
      const ai = new GoogleGenAI({ apiKey: key });
      const response = await ai.models.generateContent({ model: model || "gemini-1.5-flash", contents: prompt });
      resultText = response.text;
    } else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) return res.status(400).json({ error: "Missing OpenRouter Key" });
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": req.headers.referer || "http://localhost:3000",
          "X-Title": "The Crumb Trail"
        },
        body: JSON.stringify({
          model: model || "meta-llama/llama-3-8b-instruct",
          messages: [{ role: "user", content: prompt }]
        })
      });
      const data = await response.json();
      resultText = data.choices[0].message.content;
    } else if (provider === "ollama") {
       const url = (ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
       const response = await fetch(`${url}/api/generate`, {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
           model: model || "llama3",
           prompt: prompt,
           stream: false
         })
       });
       const data = await response.json();
       resultText = data.response;
    }
    res.json({ success: true, script: resultText.trim() });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to expand script." });
  }
});

if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa"
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}
