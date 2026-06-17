# "The Crumb Trail" Mystery Thriller Urban Story Generator

Welcome to **The Crumb Trail**, a high-end, visual-grade production suite for drafting immersive 10-episode audio thriller podcast series. Designed with a gorgeous **Frosted Glass** aesthetic, the application provides an interactive workspace to orchestrate multi-layered, suspenseful murder-mystery or missing-person stories.

## ✨ High-End Interactive Highlights

### 🎨 Premium "Frosted Glass" UI Design
* **Atmospheric Canvas:** Translucent dark obsidian panel structures framed by razor-thin borders (`border-white/10`) and dynamic underlying purple-indigo neon mesh gradients.
* **Typographical Pairings:** Modern high-contrast headlines utilizing `Space Grotesk` paired with clean screen interface fonts (`Inter`) and telemetry counters detailed in `JetBrains Mono`.
* **State Indicators:** Beautiful real-time badge states illustrating connectivity logs, latency statuses, track progress, and generation metrics.

### ⚙️ Multi-Engine AI Integration & Model Prefetching
* **Gemini Core:** Direct high-performance server-side integration powered by official `@google/genai` TypeScript SDK (utilizing `gemini-3.5-flash` or custom reasoning modes).
* **OpenRouter Router:** Call advanced external models (e.g., Llama 3 8B Instruct paid slug updated to `meta-llama/llama-3-8b-instruct`, MythoMax 13B, Mistral Instruct) using direct proxy methods with live key validation testing.
* **Automatic Model Auto-Correction:** Implemented client-side and server-side model-renaming mitigations to automatically translate the deprecated `meta-llama/llama-3-8b-instruct:free` slug to the correct paid `meta-llama/llama-3-8b-instruct` model format seamlessly, preventing any startup or localStorage-related errors.
* **Ollama Local Endpoint:** Seamlessly connect local server networks running LLMs on port `11434`.
* **Prefetch API:** The app automatically queries connected providers, cataloging available models to pre-populate intuitive dropdown selectors.

### 🎭 Full-Scale Narrative Architecture & Character Constraints
* **Startup Theme Brainstorm Generator:** New interactive ideation accelerator loaded instantly upon startup. Generates 3 random, contemporary high-concept young-adult mystery theme concepts. User has extra control to customize concepts via criteria/modifiers, and with a simple card click can instantly inject any concept style directly into the campaign DNA placeholder.
* **Stage 1: Series Architecting:** Transmute a single core mystery theme input into a structurally complex 10-episode crime campaign. Displays elegant interactive frosted bento cards displaying tech forensic keys, focal unreliable POVs, and hidden suspicious clues.
* **Stage 2: Detailed Episode Expansion:** Transmute any episode index node into an immersive, detailed literary narrative thriller script block with formatting rules (no speaker labels, no noisy SFX markers, continuous suspenseful prose).
* **Stage 3: Prose Enrichment Expand Engine:** Features a dedicated `/api/expand-script` atmospheric expansion algorithm. If the generated script is below target lengths, the model will enrich description layers, environment textures, wind, rain, physical postures, and electronic hums to safely satisfy target scales (targeting **18,000 - 19,000 characters** per chapter).
* **Character Progress Tracker:** Real-time visual character gauge indicators:
  * 🔴 Red: Below target broadcast length limit (<18,000 chars)
  * 🟢 Green: Ideal broadcast length status (18,000 - 19,000 chars)
  * 🟠 Orange: Above target length guide (>19,000 chars)

## 📁 Key File Structure Highlights
* `/server.ts`: Modern, full-stack server proxy serving static files, loading environmental variables, proxying Gemini, OpenRouter, and Ollama handshakes, and housing cleanup-regex formatting heuristics.
* `/src/App.tsx`: The primary interface. Manages deep state variables, config controls, accordion details, connection tests, character-check feedback loops, and script exports.
* `/src/index.css`: Imports tailored Google fonts and defines frosted global scrollbars and styling rules.
* `/CompleteSeriesScriptGuide.md`: Offers a single complete blueprint catalog of generated storyline elements for easy manual backup.

## 🚀 Execution Instructions

### Installation
Ensure you have all dependencies installed:
```bash
npm install
```

### Run Server dev Mode
Launch the local Express backend server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build and Start for Production
To cleanly compile React static files and Node.js bundles:
```bash
npm run build
npm start
```

---
*Created with Passion for Deep Suspense Storytelling in AI Studio Workspace.*
