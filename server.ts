import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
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

const PORT = 3000;

// List of high-quality predefined models
const PREDEFINED_MODELS = {
  gemini: [
    { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash (Default/Fast)" },
    { id: "gemini-3.1-pro-preview", name: "Gemini 3.1 Pro (Complex Reasoning - Paid Key Req.)" }
  ],
  openrouter: [
    { id: "google/gemini-2.5-flash", name: "Gemini 2.5 Flash (via OpenRouter)" },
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
        model: "gemini-3.5-flash",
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
      if (response.ok && data?.choices?.[0]?.message?.content) {
        return res.json({ success: true, message: `Connected to OpenRouter! Response: ${data.choices[0].message.content.trim()}` });
      } else {
        const errMsg = data?.error?.message || response.statusText;
        return res.status(response.status).json({ success: false, error: errMsg });
      }
    } 
    
    else if (provider === "ollama") {
      const url = (ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
      const response = await fetch(`${url}/api/tags`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(5000) // 5 seconds timeout
      });

      if (response.ok) {
        const data = await response.json();
        const models = data.models || [];
        return res.json({ 
          success: true, 
          message: `Connected to local Ollama! Found ${models.length} active models.`,
          models: models.map((m: any) => ({ id: m.name, name: `${m.name} (Local)` }))
        });
      } else {
        return res.status(response.status).json({ success: false, error: "Ollama returned an error code: " + response.status });
      }
    }

    res.status(400).json({ success: false, error: "Unknown provider requested." });
  } catch (error: any) {
    console.error("Test key error: ", error);
    res.status(500).json({ success: false, error: error.message || "Connection failed." });
  }
});

// Prefetch and list available models for client dropdown
app.get("/api/models", async (req, res) => {
  const ollamaUrl = req.query.ollamaUrl as string || "http://localhost:11434";
  let activeOllamaModels = [...PREDEFINED_MODELS.ollama];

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
  } catch (e) {
    // If local fetch fails, fallback to predefined ollama list gracefully
  }

  res.json({
    gemini: PREDEFINED_MODELS.gemini,
    openrouter: PREDEFINED_MODELS.openrouter,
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
      if (!key) {
        return res.json({ success: true, ideas: defaultOfflineIdeas, isFallback: true, msg: "Using pre-crafted offline templates (Configure Gemini API Key to generate online)." });
      }
      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } }
      });

      const response = await ai.models.generateContent({
        model: model || "gemini-3.5-flash",
        contents: systemInstructions,
        config: {
          temperature: 0.95,
          responseMimeType: "application/json"
        }
      });
      resultText = response.text || "";
    } 
    else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) {
        return res.json({ success: true, ideas: defaultOfflineIdeas, isFallback: true, msg: "Using pre-crafted offline templates (Provide key override to generate fresh)." });
      }

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "The Crumb Trail Mystery Generator"
        },
        body: JSON.stringify({
          model: model || "meta-llama/llama-3-8b-instruct",
          messages: [
            { role: "system", content: "You respond with pure JSON only." },
            { role: "user", content: systemInstructions }
          ],
          temperature: 0.95
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error?.message || response.statusText);
      }
      resultText = data?.choices?.[0]?.message?.content || "";
    } 
    else if (provider === "ollama") {
      const url = (ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
      const response = await fetch(`${url}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: model || "llama3",
          prompt: systemInstructions,
          options: { temperature: 0.95 },
          stream: false
        })
      });

      if (!response.ok) {
        throw new Error(`Ollama returned status ${response.status}`);
      }
      const data = await response.json();
      resultText = data?.response || "";
    }

    let cleanJson = resultText.trim();
    if (cleanJson.startsWith("```json")) {
      cleanJson = cleanJson.slice(7);
    }
    if (cleanJson.startsWith("```")) {
      cleanJson = cleanJson.slice(3);
    }
    if (cleanJson.endsWith("```")) {
      cleanJson = cleanJson.slice(0, -3);
    }
    cleanJson = cleanJson.trim();

    const ideas = JSON.parse(cleanJson);
    if (Array.isArray(ideas) && ideas.length >= 3) {
      return res.json({ success: true, ideas: ideas.slice(0, 3) });
    }
    res.json({ success: true, ideas: defaultOfflineIdeas, isFallback: true });
  } catch (error: any) {
    console.error("Generate Ideas Error:", error);
    res.json({ success: true, ideas: defaultOfflineIdeas, isFallback: true, msg: `Using offline templates. Live error: ${error.message}` });
  }
});

// Post action for generating the 10-episode series arc
app.post("/api/generate-series", async (req, res) => {
  const { theme, provider, apiKey, model, ollamaUrl, temperature } = req.body;
  
  if (!theme) {
    return res.status(400).json({ error: "Mystery theme input is required." });
  }

  const prompt = `You are a master mystery architect crafting a Harlem Coben-style thriller podcast series.

Given the theme: "${theme}"

Generate a 10-episode mystery arc outline. Each episode must:
- Introduce or deepen ONE or more hidden connections.
- Feature tech-enabled investigation (social media triangulation, drones, Snapmap tracking, Discord forensics, CCTV hack, IP correlation).
- Plant clear crumbs (not answers) that converge by Episode 10.
- Include realistic late-teen dialogue focus and references.
- Maintain narrative tension through misdirection, false leads, and unreliable narration.

For each of the 10 episodes, provide exactly:
1. "episodeNumber" (1 to 10)
2. "title" (intriguing, not explanatory)
3. "plotSummary" (2-3 sentences revealing surface-level tension/conflict only)
4. "crumbs" (an array of 3-4 subtle clues. The listener won't fully comprehend them until Episode 9 or 10)
5. "techElement" (specific tool, device, or digital forensic application utilized)
6. "characterFocus" (primary POV detective, suspect, or unreliable narrator)

You MUST respond strictly with a valid JSON array of exactly 10 objects representing the episodes. No conversational talk, no markdown wrappers like \`\`\`json, just pure raw JSON output.
The format must match:
[
  {
    "episodeNumber": 1,
    "title": "Title Here",
    "plotSummary": "Plot here...",
    "crumbs": ["crumb 1", "crumb 2", "crumb 3"],
    "techElement": "Forensic Snapchat data analysis",
    "characterFocus": "Maya's classmate (unreliable)"
  },
  ...
]`;

  try {
    let resultText = "";

    if (provider === "gemini") {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) {
        return res.status(400).json({ error: "Missing Gemini API Key." });
      }
      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } }
      });

      const response = await ai.models.generateContent({
        model: model || "gemini-3.5-flash",
        contents: prompt,
        config: {
          temperature: temperature || 0.85,
          responseMimeType: "application/json"
        }
      });
      resultText = response.text || "";
    } 
    
    else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) {
        return res.status(400).json({ error: "Missing OpenRouter API Key." });
      }

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "The Crumb Trail Mystery Generator"
        },
        body: JSON.stringify({
          model: model || "meta-llama/llama-3-8b-instruct",
          messages: [
            { role: "system", content: "You respond with pure JSON only." },
            { role: "user", content: prompt }
          ],
          temperature: temperature || 0.85
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error?.message || response.statusText);
      }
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

      if (!response.ok) {
        throw new Error(`Ollama returned status ${response.status}`);
      }
      const data = await response.json();
      resultText = data?.response || "";
    }

    // Clean JSON wrappers
    let cleanJson = resultText.trim();
    if (cleanJson.startsWith("```json")) {
      cleanJson = cleanJson.slice(7);
    }
    if (cleanJson.startsWith("```")) {
      cleanJson = cleanJson.slice(3);
    }
    if (cleanJson.endsWith("```")) {
      cleanJson = cleanJson.slice(0, -3);
    }
    cleanJson = cleanJson.trim();

    const outlineArray = JSON.parse(cleanJson);
    res.json({ success: true, outline: outlineArray });
  } catch (error: any) {
    console.error("Series Architecture Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate series outline." });
  }
});

// Post action for generating the detailed episode expansion
app.post("/api/generate-episode", async (req, res) => {
  const { 
    theme, 
    provider, 
    apiKey, 
    model, 
    ollamaUrl, 
    temperature,
    episodeNumber,
    episodePlotSummary,
    crumbs,
    techElement,
    characterFocus,
    fullOutline
  } = req.body;

  const prompt = `You are crafting an immersive, slow-burning Episode ${episodeNumber} of a Harlem Coben-style mystery thriller podcast series.

**Series Context:**
- Overall Mystery Theme: "${theme}"
- Series Arc Outline: ${JSON.stringify(fullOutline)}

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
      if (!key) {
        return res.status(400).json({ error: "Missing Gemini API Key." });
      }
      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } }
      });

      const response = await ai.models.generateContent({
        model: model || "gemini-3.5-flash",
        contents: prompt,
        config: {
          temperature: temperature || 0.85
          // config could specify maxOutputTokens but recommended size in systemInstruction
        }
      });
      resultText = response.text || "";
    } 
    
    else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) {
        return res.status(400).json({ error: "Missing OpenRouter API Key." });
      }

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "The Crumb Trail Mystery Generator"
        },
        body: JSON.stringify({
          model: model || "meta-llama/llama-3-8b-instruct",
          messages: [{ role: "user", content: prompt }],
          temperature: temperature || 0.85
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error?.message || response.statusText);
      }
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

      if (!response.ok) {
        throw new Error(`Ollama returned status ${response.status}`);
      }
      const data = await response.json();
      resultText = data?.response || "";
    }

    // Strip pre-text explanation if any remains (heuristics)
    let cleanText = resultText.trim();
    if (cleanText.startsWith("Here is your completed script") || cleanText.startsWith("Here is Episode")) {
      const firstLineBreak = cleanText.indexOf("\n\n");
      if (firstLineBreak !== -1) {
        cleanText = cleanText.slice(firstLineBreak).trim();
      }
    }

    res.json({ success: true, script: cleanText });
  } catch (error: any) {
    console.error("Episode Expansion Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate detailed episode script." });
  }
});

// Appending / Expander API endpoint. If the user's generated script is below 18,000 characters,
// this expands it dynamically in content style to reach the target length!
app.post("/api/expand-script", async (req, res) => {
  const { 
    currentScript, 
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
    targetCharactersLength
  } = req.body;

  if (!currentScript) {
    return res.status(400).json({ error: "Existing script is required to expand." });
  }

  const prompt = `You are a professional mystery thriller podcast editor. We have generated an initial script block for Episode ${episodeNumber} of "${theme}", but it is too short and needs deep atmospheric expansion to meet broadcasting length standards.

Your task is to rewrite, expand, and heavily enrich the descriptions, internal dialogue, scenery, and forensic details of this script to add significant literary depth and length. Do NOT summarize or shorten anything. Expand descriptions in detail (e.g., deep-diving on the tactile sensations of tech gadgets, the digital interference patterns on a CCTV screen, characters' shallow breathing, shadows under brick alleyways, or tension in lingering eye contact).

We strictly require the script to feel slow-burned, suspenseful, and detailed. 

Follow these formatting rules strictly:
- No comments, no speaker tags (no ALICE: Bob:), no sound cue markdown ([phone rings]), just raw narrative paragraphs.
- Return ONLY the fully expanded story text.

Here is the current script to enrich and expand:
---
${currentScript}
---

Begin the vastly expanded, deep atmospheric narrative block immediately:`;

  try {
    let resultText = "";

    if (provider === "gemini") {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) {
        return res.status(400).json({ error: "Missing Gemini API Key." });
      }
      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } }
      });

      const response = await ai.models.generateContent({
        model: model || "gemini-3.5-flash",
        contents: prompt,
        config: { temperature: temperature || 0.85 }
      });
      resultText = response.text || "";
    } 
    
    else if (provider === "openrouter") {
      const key = apiKey || process.env.OPENROUTER_API_KEY;
      if (!key) {
        return res.status(400).json({ error: "Missing OpenRouter API Key." });
      }

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${key}`,
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "The Crumb Trail Mystery Generator"
        },
        body: JSON.stringify({
          model: model || "meta-llama/llama-3-8b-instruct",
          messages: [{ role: "user", content: prompt }],
          temperature: temperature || 0.85
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error?.message || response.statusText);
      }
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

      if (!response.ok) {
        throw new Error(`Ollama returned status ${response.status}`);
      }
      const data = await response.json();
      resultText = data?.response || "";
    }

    res.json({ success: true, script: resultText.trim() });
  } catch (error: any) {
    console.error("Expansion Error:", error);
    res.status(500).json({ error: error.message || "Failed to expand script." });
  }
});

// Serve frontend build static files in production or Vite middleware in development
if (process.env.NODE_ENV !== "production") {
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

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
