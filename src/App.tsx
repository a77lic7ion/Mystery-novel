import React, { useState, useEffect } from "react";
import { 
  Tv, 
  Settings, 
  Terminal as TerminalIcon, 
  ChevronRight, 
  ChevronDown, 
  ListRestart, 
  Download, 
  Copy, 
  RefreshCw, 
  Check, 
  AlertTriangle, 
  AlertCircle, 
  Layers, 
  Sparkles, 
  Cpu, 
  PenTool, 
  BookOpen,
  ArrowLeft,
  Search,
  CheckCircle2,
  Trash2,
  HelpCircle
} from "lucide-react";
import { EpisodeOutline, LLMProvider, ProviderConfig, SeriesMetadata } from "./types";

export default function App() {
  // Theme state
  const [seriesTheme, setSeriesTheme] = useState<string>(() => {
    return localStorage.getItem("crumbtrail_theme") || "A missing influencer is found alive inside an abandoned metropolitan underground system, tracked by cyber-teen sleuths using geofenced digital fingerprints.";
  });

  // Outline state (10 episodes)
  const [outline, setOutline] = useState<EpisodeOutline[]>(() => {
    const saved = localStorage.getItem("crumbtrail_outline");
    return saved ? JSON.parse(saved) : [];
  });

  // Generated Episode Scripts
  const [episodeScripts, setEpisodeScripts] = useState<Record<number, string>>(() => {
    const saved = localStorage.getItem("crumbtrail_scripts");
    return saved ? JSON.parse(saved) : {};
  });

  // Providers configurations
  const [config, setConfig] = useState<ProviderConfig>(() => {
    const saved = localStorage.getItem("crumbtrail_config");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.model === "meta-llama/llama-3-8b-instruct:free") {
          parsed.model = "meta-llama/llama-3-8b-instruct";
        }
        return parsed;
      } catch (e) {
        // Fallback to default
      }
    }
    return {
      provider: "gemini",
      apiKey: "",
      model: "gemini-3.5-flash",
      ollamaUrl: "http://localhost:11434",
      temperature: 0.85
    };
  });

  // Saved available models lists (Prefetched)
  const [models, setModels] = useState<{ gemini: any[]; openrouter: any[]; ollama: any[] }>({
    gemini: [
      { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash (Default/Fast)" },
      { id: "gemini-3.1-pro-preview", name: "Gemini 3.1 Pro (Complex Reasoning - Paid Key)" }
    ],
    openrouter: [
      { id: "google/gemini-2.5-flash", name: "Gemini 2.5 Flash (via OpenRouter)" },
      { id: "meta-llama/llama-3-8b-instruct", name: "Llama 3 8B Instruct" },
      { id: "meta-llama/llama-3-70b-instruct", name: "Llama 3 70B Instruct" },
      { id: "gryphe/mythomax-l2-13b", name: "MythoMax 13B (Excellent for Creative Prose)" },
      { id: "mistralai/mistral-7b-instruct", name: "Mistral 7B Instruct" }
    ],
    ollama: [
      { id: "llama3", name: "Llama 3" },
      { id: "mistral", name: "Mistral" },
      { id: "gemma2", name: "Gemma 2" }
    ]
  });

  // Current active viewport and editing episode state
  const [activeEpisodeNum, setActiveEpisodeNum] = useState<number | null>(null);
  
  // Terminal Logs Console output state
  const [logs, setLogs] = useState<string[]>([
    "[09:42:12] Crumb Trail Architect loaded. Ready to build series.",
    "[09:42:15] System ready. Local storage synchronized."
  ]);

  // Loading indicator states
  const [isGeneratingOutline, setIsGeneratingOutline] = useState(false);
  const [isGeneratingEpisodeNum, setIsGeneratingEpisodeNum] = useState<number | null>(null);
  const [isExpandingEpisodeNum, setIsExpandingEpisodeNum] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  // Suggested startup random ideas
  const [suggestedIdeas, setSuggestedIdeas] = useState<string[]>([]);
  const [isGeneratingIdeas, setIsGeneratingIdeas] = useState(false);
  const [customIdeaCriteria, setCustomIdeaCriteria] = useState("");

  // Expanded episodes list for detailed accordion in outline view
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>({});

  // Fetch prefetched models list from backend
  const fetchModels = async (ollamaEndpoint = config.ollamaUrl) => {
    addLog(`[SYSTEM] Fetching available models for ${config.provider}...`);
    try {
      const res = await fetch(`/api/models?ollamaUrl=${encodeURIComponent(ollamaEndpoint)}&openRouterKey=${encodeURIComponent(config.apiKey)}`);
      if (res.ok) {
        const data = await res.json();
        setModels(data);
        addLog(`[SYSTEM] Loaded metadata checklist. Gemini: ${data.gemini.length}, OpenRouter: ${data.openrouter.length}, Ollama: ${data.ollama.length} models.`);
      }
    } catch (e) {
      addLog(`[WARNING] Failed to fetch server models list. Using fallback models.`);
    }
  };

  const fetchRandomIdeas = async (criteria = "") => {
    setIsGeneratingIdeas(true);
    addLog(`[SYSTEM] Querying brainstorm accelerator for 3 random mystery themes...`);
    try {
      const response = await fetch("/api/generate-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: config.provider,
          apiKey: config.apiKey,
          model: config.model,
          ollamaUrl: config.ollamaUrl,
          promptAddition: criteria
        })
      });
      const data = await response.json();
      if (response.ok && data.success && Array.isArray(data.ideas)) {
        setSuggestedIdeas(data.ideas);
        addLog(`[SUCCESS] Brainstorm accelerator generated 3 concepts.`);
        if (data.msg) {
          addLog(`[INFO] Ideation status: ${data.msg}`);
        }
      }
    } catch (e) {
      addLog(`[WARNING] Brainstorm network request failed. Utilizing premium local samples.`);
    } finally {
      setIsGeneratingIdeas(false);
    }
  };

  useEffect(() => {
    fetchModels();
    fetchRandomIdeas();
  }, []);

  // Sync state to localstorage
  useEffect(() => {
    localStorage.setItem("crumbtrail_theme", seriesTheme);
  }, [seriesTheme]);

  useEffect(() => {
    localStorage.setItem("crumbtrail_outline", JSON.stringify(outline));
  }, [outline]);

  useEffect(() => {
    localStorage.setItem("crumbtrail_scripts", JSON.stringify(episodeScripts));
  }, [episodeScripts]);

  useEffect(() => {
    localStorage.setItem("crumbtrail_config", JSON.stringify(config));
  }, [config]);

  // Re-fetch models when provider or API key changes (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchModels();
    }, 1000);
    return () => clearTimeout(timer);
  }, [config.provider, config.apiKey]);

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [`[${timestamp}] ${message}`, ...prev.slice(0, 40)]);
  };

  // Run test capability for specified API connections
  const testConnection = async (selectedProvider: LLMProvider) => {
    setIsTesting(true);
    setTestResult(null);
    addLog(`[TEST] Verifying server handshake/connectivity with ${selectedProvider.toUpperCase()}...`);
    try {
      const response = await fetch("/api/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: selectedProvider,
          apiKey: config.apiKey,
          ollamaUrl: config.ollamaUrl
        })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setTestResult({ success: true, message: data.message });
        addLog(`[SUCCESS] Connection verified: ${data.message}`);
        // If Ollama returned models, reload models
        if (selectedProvider === "ollama" && data.models) {
          setModels(prev => ({ ...prev, ollama: data.models }));
        }
      } else {
        setTestResult({ success: false, message: data.error || "Access Test Failed" });
        addLog(`[ERROR] Connection failed: ${data.error || "Invalid Credentials"}`);
      }
    } catch (error: any) {
      setTestResult({ success: false, message: error.message || "Endpoint network timeout." });
      addLog(`[ERROR] Networking failure: ${error.message}`);
    } finally {
      setIsTesting(false);
    }
  };

  // Generate 10-episode Architect Outline
  const generateSeriesOutline = async () => {
    if (!seriesTheme.trim()) {
      alert("Please provide a mystery theme.");
      return;
    }
    setIsGeneratingOutline(true);
    addLog(`[ARCHITECT] Requesting 10-Episode outline based on theme: "${seriesTheme.substring(0, 45)}..."`);
    try {
      const response = await fetch("/api/generate-series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme: seriesTheme,
          provider: config.provider,
          apiKey: config.apiKey,
          model: config.model,
          ollamaUrl: config.ollamaUrl,
          temperature: config.temperature
        })
      });
      const data = await response.json();
      if (response.ok && data.success && Array.isArray(data.outline)) {
        setOutline(data.outline);
        // Clear old saved transcripts to prevent narrative incoherence
        setEpisodeScripts({});
        addLog(`[SUCCESS] 10-Episode series blueprint drafted successfully!`);
      } else {
        addLog(`[ERROR] Outline expansion failed: ${data.error || "Format verification rejection."}`);
        alert(`Failed to generate outline: ${data.error || "Please check your connectivity settings."}`);
      }
    } catch (error: any) {
      addLog(`[ERROR] Networking error while generating outline: ${error.message}`);
      alert("Network communication error.");
    } finally {
      setIsGeneratingOutline(false);
    }
  };

  const getFullMarkdownDownloadContent = () => {
    let md = `# "The Crumb Trail" - Mystery Thriller Series Script\n\n`;
    md += `## Series Theme:\n> ${seriesTheme}\n\n`;
    md += `## 10-Episode Architecture Arc:\n\n`;
    
    outline.forEach(ep => {
      md += `### Episode ${ep.episodeNumber}: ${ep.title}\n`;
      md += `- **Focus POV / Rel Narrator:** ${ep.characterFocus}\n`;
      md += `- **Investigation Tech Element:** ${ep.techElement}\n`;
      md += `- **Plot Teaser:** ${ep.plotSummary}\n`;
      md += `- **Subtle Crumbs Planted:**\n`;
      ep.crumbs.forEach(crumb => {
        md += `  * ${crumb}\n`;
      });
      md += `\n`;
    });

    md += `---\n\n## Complete Broadcast Episode Scripts\n\n`;
    
    for (let i = 1; i <= 10; i++) {
      md += `### EPISODE ${i}: ${outline.find(ep => ep.episodeNumber === i)?.title || "Untitled"}\n\n`;
      if (episodeScripts[i]) {
        md += `${episodeScripts[i]}\n\n`;
      } else {
        md += `*Script draft outstanding. Generate this episode via the "The Crumb Trail" Story suite UI.*\n\n`;
      }
      md += `---\n\n`;
    }

    return md;
  };

  const downloadFullSeriesMarkdown = () => {
    const text = getFullMarkdownDownloadContent();
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "the_crumb_trail_complete_mystery_series.md");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addLog(`[SUCCESS] Downloader prepared complete series .md catalog bundle.`);
  };

  // Generate detailed episode manuscript
  const generateEpisodeScript = async (epNum: number) => {
    const epDetails = outline.find(e => e.episodeNumber === epNum);
    if (!epDetails) return;

    setIsGeneratingEpisodeNum(epNum);
    addLog(`[SCRIPT] Drafting full narrative expansion for Episode ${epNum}: "${epDetails.title}"`);
    try {
      const response = await fetch("/api/generate-episode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme: seriesTheme,
          provider: config.provider,
          apiKey: config.apiKey,
          model: config.model,
          ollamaUrl: config.ollamaUrl,
          temperature: config.temperature,
          episodeNumber: epNum,
          episodePlotSummary: epDetails.plotSummary,
          crumbs: epDetails.crumbs,
          techElement: epDetails.techElement,
          characterFocus: epDetails.characterFocus,
          fullOutline: outline
        })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setEpisodeScripts(prev => ({
          ...prev,
          [epNum]: data.script
        }));
        addLog(`[SUCCESS] Episode ${epNum} written! Check character count guidelines.`);
        setActiveEpisodeNum(epNum);
      } else {
        addLog(`[ERROR] Episode ${epNum} expansion failed: ${data.error || "Response formatting rejection"}`);
        alert(`Failed to expand episode script: ${data.error}`);
      }
    } catch (e: any) {
      addLog(`[ERROR] Networking critical failure: ${e.message}`);
    } finally {
      setIsGeneratingEpisodeNum(null);
    }
  };

  // Expand existing script text (pad with high-end suspense prose to match 18,000 character length constraint)
  const expandScriptLength = async (epNum: number) => {
    const currentText = episodeScripts[epNum];
    if (!currentText) return;

    const epDetails = outline.find(e => e.episodeNumber === epNum);
    if (!epDetails) return;

    setIsExpandingEpisodeNum(epNum);
    addLog(`[EDITOR] Deepening suspense and environmental atmosphere to satisfy character range for Ep. ${epNum}...`);
    try {
      const response = await fetch("/api/expand-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentScript: currentText,
          theme: seriesTheme,
          provider: config.provider,
          apiKey: config.apiKey,
          model: config.model,
          ollamaUrl: config.ollamaUrl,
          temperature: config.temperature,
          episodeNumber: epNum,
          episodePlotSummary: epDetails.plotSummary,
          techElement: epDetails.techElement,
          crumbs: epDetails.crumbs,
          targetCharactersLength: 18500
        })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setEpisodeScripts(prev => ({
          ...prev,
          [epNum]: data.script
        }));
        addLog(`[SUCCESS] Episode ${epNum} script successfully expanded with intense atmospheric tone!`);
      } else {
        addLog(`[ERROR] Atmospheric rewrite failed: ${data.error}`);
        alert(`Failed to expand script: ${data.error}`);
      }
    } catch (e: any) {
      addLog(`[ERROR] Connection error during prose enrichment: ${e.message}`);
    } finally {
      setIsExpandingEpisodeNum(null);
    }
  };

  // Helper function to color code character constraints
  // Target: 18,000 - 19,000 characters
  const getCharStats = (text: string) => {
    const total = text ? text.length : 0;
    if (total === 0) return { label: "No Script", color: "text-slate-400 bg-slate-500/10 border-slate-500/20", icon: "pending" };
    if (total < 18000) return { label: "Below limit (< 18k)", color: "text-rose-400 bg-rose-500/10 border-rose-500/20", icon: "alert" };
    if (total >= 18000 && total <= 19000) return { label: "Perfect Length (18k-19k)", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20", icon: "check" };
    return { label: "Exceeded Target Limit (> 19k)", color: "text-amber-400 bg-amber-500/10 border-amber-500/20", icon: "alert" };
  };

  const getWordCount = (text: string) => {
    if (!text) return 0;
    return text.trim().split(/\s+/).filter(Boolean).length;
  };

  const toggleCard = (num: number) => {
    setExpandedCards(prev => ({
      ...prev,
      [num]: !prev[num]
    }));
  };

  const handleManualScriptChange = (epNum: number, value: string) => {
    setEpisodeScripts(prev => ({
      ...prev,
      [epNum]: value
    }));
  };

  const clearAllSeries = () => {
    if (confirm("Are you sure you want to completely reset this mystery thriller project? You will lose the current outline and script chapters.")) {
      setOutline([]);
      setEpisodeScripts({});
      setSeriesTheme("A missing influencer is found alive inside an abandoned metropolitan underground system, tracked by cyber-teen sleuths using geofenced digital fingerprints.");
      addLog("[SYSTEM] Project state fully cleared.");
    }
  };

  // Copy helper
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    addLog("[UI] Copied episode script directly to system clipboard.");
    alert("Script copied to clipboard!");
  };

  // Calculate current total performance metric
  const totalCharactersGenerated = Object.values(episodeScripts).reduce((acc: number, curr: any) => acc + (curr ? (curr as string).length : 0), 0);
  const totalEpisodesBuiltCount = Object.keys(episodeScripts).length;

  return (
    <div id="app-root" className="min-h-screen bg-[#070b13] text-slate-100 relative overflow-x-hidden flex flex-col font-sans grid-bg">
      {/* Background Neon Mesh Gradients for Frosted Glass Depth */}
      <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[50%] bg-blue-600/10 rounded-full blur-[140px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[50%] bg-purple-600/10 rounded-full blur-[140px] pointer-events-none"></div>
      <div className="absolute top-[40%] left-[30%] w-[50%] h-[40%] bg-indigo-500/5 rounded-full blur-[160px] pointer-events-none"></div>

      {/* Glassmorphic Nav/Header */}
      <header className="sticky top-0 z-50 h-16 shrink-0 bg-[#080d16]/75 backdrop-blur-md border-b border-white/10 px-4 md:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 rounded-xl flex items-center justify-center font-bold text-white shadow-xl shadow-indigo-950/20">
            <Tv className="w-5 h-5 text-cyan-200" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-[#00D9FF]">Urban Thriller Architect</span>
            <h1 className="text-lg md:text-xl font-semibold tracking-tight leading-none text-slate-100">
              The Crumb Trail <span className="text-slate-400 font-mono text-xs font-normal">v2.4</span>
            </h1>
          </div>
        </div>

        {/* Global Action Header Items */}
        <div className="flex items-center gap-2 md:gap-4">
          <button 
            onClick={() => fetchModels()}
            className="hidden md:inline-flex px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium transition-all text-slate-300"
          >
            Refetch Active Models
          </button>
          <button
            onClick={downloadFullSeriesMarkdown}
            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-indigo-600/20 transition-all text-white border border-indigo-500/30"
          >
            <Download className="w-3.5 h-3.5" />
            Download Complete Script (.md)
          </button>
        </div>
      </header>

      {/* Main Content Layout Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">
        
        {/* LEFT COLUMN: Controls, Credentials, & Logs Console - span 3 */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          
          {/* PROVIDERS PANEL: Beautiful Frosted Glass Panel */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5 shadow-xl shadow-black/30 relative overflow-hidden group">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xs font-bold text-slate-300 uppercase tracking-widest flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" /> API Providers & Keys
              </h2>
              <span className="text-[10px] text-slate-400 font-mono bg-white/5 px-2 py-0.5 rounded border border-white/5">Multi-Engine</span>
            </div>

            <p className="text-xs text-slate-400 mb-4 font-sans">
              Connect server-side Gemini, OpenRouter, or local Ollama endpoints to orchestrate storylines.
            </p>

            <div className="space-y-4">
              
              {/* CURRENT ACTIVE SELECTION */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Active Core Engine</label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-black/40 rounded-lg border border-white/5">
                  {(["gemini", "openrouter", "ollama"] as LLMProvider[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        const defaultModel = p === 'gemini' ? 'gemini-3.5-flash' : p === 'openrouter' ? 'meta-llama/llama-3-8b-instruct' : 'llama3';
                        setConfig(prev => ({ ...prev, provider: p, model: defaultModel }));
                        addLog(`[UI] Switched engine provider to ${p.toUpperCase()}. Modified model selection.`);
                      }}
                      className={`py-1.5 text-xs rounded font-medium capitalize transition-all ${
                        config.provider === p 
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/50" 
                          : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* DYNAMIC API CONFIG FORM FOR SELECTED */}
              {config.provider === "gemini" && (
                <div className="p-3.5 rounded-xl bg-indigo-950/10 border border-indigo-500/20 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-indigo-400"></span> Gemini Core
                    </span>
                    <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-mono">SERVER NATIVE</span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Custom API Key (Optional)</span>
                      <span className="text-indigo-400">Falls back to server secrets</span>
                    </div>
                    <input 
                      type="password" 
                      value={config.apiKey}
                      onChange={(e) => setConfig(prev => ({ ...prev, apiKey: e.target.value }))}
                      placeholder="Enter Google Studio Key Override" 
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-300 placeholder:text-slate-600 outline-none focus:border-indigo-500/50"
                    />
                  </div>
                </div>
              )}

              {config.provider === "openrouter" && (
                <div className="p-3.5 rounded-xl bg-purple-950/10 border border-purple-500/20 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-purple-400"></span> OpenRouter Router
                    </span>
                    <span className="text-[9px] bg-purple-500/20 text-purple-300 px-1.5 py-0.5 rounded font-mono">EXTERNAL API</span>
                  </div>
                  <div>
                    <label className="block text:[10px] text-slate-400 mb-1 font-mono text-[10px]">OPENROUTER_API_KEY</label>
                    <input 
                      type="password" 
                      value={config.apiKey}
                      onChange={(e) => setConfig(prev => ({ ...prev, apiKey: e.target.value }))}
                      placeholder="sk-or-xxxxxxxxxxxxxxxxxxxx" 
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-300 placeholder:text-slate-600 outline-none focus:border-purple-500/50"
                    />
                  </div>
                </div>
              )}

              {config.provider === "ollama" && (
                <div className="p-3.5 rounded-xl bg-emerald-950/10 border border-emerald-500/20 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400"></span> Local Ollama Connection
                    </span>
                    <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-mono">127.0.0.1</span>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1 text-[10px]">Ollama Host Service URL</label>
                    <input 
                      type="text" 
                      value={config.ollamaUrl}
                      onChange={(e) => setConfig(prev => ({ ...prev, ollamaUrl: e.target.value }))}
                      placeholder="http://localhost:11434" 
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-300 placeholder:text-slate-600 outline-none focus:border-emerald-500/50"
                    />
                  </div>
                </div>
              )}

              {/* TEST TRIGGER */}
              <button
                onClick={() => testConnection(config.provider)}
                disabled={isTesting}
                className="w-full py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-900/30 font-display transition-all"
              >
                {isTesting ? (
                  <RefreshCw className="w-3 h-3 animate-spin text-indigo-200" />
                ) : (
                  <Sparkles className="w-3 h-3 text-cyan-300" />
                )}
                Verify {config.provider.toUpperCase()} Settings
              </button>

              {/* TEST OUTPUT RESULT */}
              {testResult && (
                <div className={`p-3 rounded-lg border text-xs flex gap-2 overflow-hidden ${
                  testResult.success 
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300" 
                    : "bg-rose-500/10 border-rose-500/20 text-rose-300"
                }`}>
                  {testResult.success ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                  )}
                  <div className="flex-1 overflow-x-auto whitespace-pre-line font-mono text-[10px]">
                    {testResult.message}
                  </div>
                </div>
              )}

            </div>
          </div>

          {/* TELEMETRY & SYSTEM LOG PANEL */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5 shadow-xl shadow-black/30 flex-1 flex flex-col min-h-[250px]">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-xs font-bold text-slate-300 uppercase tracking-widest flex items-center gap-2">
                <TerminalIcon className="w-4 h-4 text-[#00D9FF]" /> Telemetry & Output Logs
              </h2>
              <button 
                onClick={() => setLogs([])}
                className="text-[10px] text-slate-500 hover:text-slate-300 transition-all underline"
              >
                Clear
              </button>
            </div>

            <div className="flex-1 bg-black/40 rounded-xl p-3 border border-white/5 overflow-y-auto max-h-[350px] font-mono text-[10px] space-y-2.5">
              {logs.length === 0 ? (
                <div className="text-slate-600 italic">No output telemetry currently registered.</div>
              ) : (
                logs.map((log, index) => {
                  let logColor = "text-slate-400";
                  if (log.includes("[SUCCESS]")) logColor = "text-emerald-400";
                  else if (log.includes("[ERROR]")) logColor = "text-rose-400";
                  else if (log.includes("[WARNING]")) logColor = "text-amber-400";
                  else if (log.includes("[ARCHITECT]")) logColor = "text-cyan-400";
                  else if (log.includes("[SCRIPT]")) logColor = "text-indigo-400";
                  return (
                    <div key={index} className={`${logColor} border-b border-white/5 pb-1`}>
                      {log}
                    </div>
                  );
                })
              )}
            </div>
            
            <div className="mt-3 p-3 bg-white/5 rounded-xl border border-white/5 text-[10px] text-slate-400 flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Active Episodes: {totalEpisodesBuiltCount}/10</span>
              </div>
              <div className="text-slate-500">|</div>
              <div>Series Length: {totalCharactersGenerated.toLocaleString()} Chars</div>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: The Interactive Series Architect Workspace - span 9 */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* THE ORIGINAL INPUT PORT ZONE */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/15 rounded-3xl p-6 shadow-xl shadow-black/40 relative">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2 mb-2 font-display">
              <Sparkles className="w-5 h-5 text-indigo-400" /> Start Here: Choose Theme & Model Setup
            </h2>
            <p className="text-xs text-slate-400 mb-4 font-sans leading-relaxed">
              Define the series' core mystery theme below. Our AI Architect will structure an immersive, high-stakes, 10-episode thriller storyline including key digital forensics and plot crumbs.
            </p>

            <div className="space-y-4">
              {/* THEME TEXTAREA */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  Mystery Campaign Theme DNA
                </label>
                <textarea
                  value={seriesTheme}
                  onChange={(e) => setSeriesTheme(e.target.value)}
                  placeholder="e.g., A deep-fake influencer mystery tracing geofenced digital fingerprints across Harlem Coben-style hidden tunnels."
                  rows={3}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3.5 text-xs text-slate-200 outline-none focus:border-indigo-500/50 resize-none font-sans"
                />
              </div>

              {/* Startup brainstorm ideas controller with extra user custom criteria control */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3 shadow-inner">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                  <div>
                    <span className="text-xs font-semibold text-[#00D9FF] uppercase tracking-wider flex items-center gap-1.5 font-display">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Theme Brainstorm Generator
                    </span>
                    <span className="text-[10px] text-slate-500 font-sans block">Generated on startup. Click on any card below to instantly inject into campaign DNA.</span>
                  </div>
                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <input 
                      type="text" 
                      value={customIdeaCriteria}
                      onChange={(e) => setCustomIdeaCriteria(e.target.value)}
                      placeholder="Add criteria e.g. heist, hacking..."
                      className="bg-black/40 text-[11px] text-slate-300 px-2.5 py-1.5 rounded-lg border border-white/10 w-full md:max-w-[190px] outline-none placeholder:text-slate-600 focus:border-indigo-500"
                    />
                    <button
                      onClick={() => fetchRandomIdeas(customIdeaCriteria)}
                      disabled={isGeneratingIdeas}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white font-semibold text-xs transition-all flex items-center gap-1 shrink-0 select-none shadow shadow-indigo-950 border border-indigo-400/30"
                    >
                      {isGeneratingIdeas ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" /> : <RefreshCw className="w-3.5 h-3.5 text-white" />}
                      Re-Roll Ideas
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {suggestedIdeas.length === 0 ? (
                    <div className="col-span-3 text-center py-4 text-xs text-slate-500 font-mono">
                      Querying connected engines to generate contemporary concepts...
                    </div>
                  ) : (
                    suggestedIdeas.map((idea, i) => (
                      <div 
                        key={i}
                        onClick={() => {
                          setSeriesTheme(idea);
                          addLog(`[UI] Loaded brainstormed idea concept: "${idea.substring(0, 45)}..."`);
                        }}
                        className={`p-3 rounded-xl bg-black/30 border text-left cursor-pointer transition-all duration-200 group flex flex-col justify-between ${
                          seriesTheme === idea 
                            ? "border-[#00D9FF] bg-cyan-950/10 shadow-lg shadow-cyan-950/25" 
                            : "border-white/5 hover:border-white/15 hover:bg-white/5"
                        }`}
                      >
                        <p className="text-[11px] text-slate-300 leading-relaxed font-sans line-clamp-3 mb-2 select-none">
                          {idea}
                        </p>
                        <span className="text-[9px] text-[#00D9FF] font-medium tracking-wider uppercase opacity-80 group-hover:opacity-100 transition-opacity flex items-center gap-1 font-mono">
                          {seriesTheme === idea ? "SELECTED CONCEPT ✓" : "ACTIVATE"} <ChevronRight className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* MODEL CONFIG DROWDOWNS */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Available Model selector */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      LLM Expansion Model
                    </label>
                    <button
                      onClick={() => fetchModels()}
                      title="Refresh Model List"
                      className="text-indigo-400 hover:text-indigo-300 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <select
                    value={config.model}
                    onChange={(e) => setConfig(prev => ({ ...prev, model: e.target.value }))}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 focus:border-indigo-500/50 outline-none"
                  >
                    {config.provider === "gemini" && models.gemini.map(m => (
                      <option key={m.id} value={m.id} className="bg-[#0f111a] text-slate-200">{m.name}</option>
                    ))}
                    {config.provider === "openrouter" && models.openrouter.map(m => (
                      <option key={m.id} value={m.id} className="bg-[#0f111a] text-[#fff]">{m.name}</option>
                    ))}
                    {config.provider === "ollama" && models.ollama.map(m => (
                      <option key={m.id} value={m.id} className="bg-[#0f111a] text-slate-200">{m.name}</option>
                    ))}
                  </select>
                </div>

                {/* TEMPERATURE SLIDER */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      Creativity (Temp)
                    </label>
                    <span className="text-xs text-indigo-400 font-mono font-bold">{config.temperature}</span>
                  </div>
                  <input
                    type="range"
                    min="0.7"
                    max="1.0"
                    step="0.05"
                    value={config.temperature}
                    onChange={(e) => setConfig(prev => ({ ...prev, temperature: parseFloat(e.target.value) }))}
                    className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-black/40 rounded-lg"
                  />
                </div>

                {/* ARCHITECT TRIGGER */}
                <div className="flex items-end">
                  <button
                    onClick={generateSeriesOutline}
                    disabled={isGeneratingOutline || !seriesTheme.trim()}
                    className="w-full py-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:opacity-90 disabled:opacity-50 text-white rounded-xl text-xs font-bold font-display shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 h-9 border border-indigo-500/30"
                  >
                    {isGeneratingOutline ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    ) : (
                      <Layers className="w-4 h-4 text-cyan-200" />
                    )}
                    Generate 10-Episode Arc Plan
                  </button>
                </div>

              </div>
            </div>
          </div>

          {/* DYNAMIC CAMPAIGN VIEW SYSTEM */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl shadow-black/30 flex-1 flex flex-col justify-between">
            
            {/* NO CAMPAIGN UNTIL PLANNED */}
            {outline.length === 0 ? (
              <div className="flex-1 py-14 flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-slate-500 mb-4 animate-pulse-slow">
                  <BookOpen className="w-8 h-8 text-indigo-400" />
                </div>
                <h3 className="text-base font-semibold text-slate-200 mb-1 font-display">No Storyline Planned Yet</h3>
                <p className="text-xs text-slate-500 max-w-sm mb-6">
                  Click the "Generate 10-Episode Arc Plan" button above using our ambient dark tools to plot your master crime campaign!
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      setSeriesTheme("An anonymous smartphone drop reveals encrypted audio recordings incriminating the school's star athlete in a regional heist.");
                      addLog("[UI] Loaded thematic preset: Encrypted phone audio drop.");
                    }}
                    className="px-3 py-1.5 bg-white/5 hover:bg-white/10 transition-colors border border-white/5 rounded-lg text-[11px] text-slate-400"
                  >
                    Preset: Smart drop
                  </button>
                  <button 
                    onClick={() => {
                      setSeriesTheme("Three teenagers build a rogue tracking drone to follow a bizarre midnight shuttle bus, revealing a corporate digital testing facility.");
                      addLog("[UI] Loaded thematic preset: High altitude drone tracking.");
                    }}
                    className="px-3 py-1.5 bg-white/5 hover:bg-white/10 transition-colors border border-white/5 rounded-lg text-[11px] text-slate-400"
                  >
                    Preset: Night drone
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                
                {/* EPISODE BLUEPRINT GRID TIMELINE */}
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h3 className="text-sm font-semibold tracking-wide text-slate-200 font-display">
                        Detailed 10-Episode Campaign Blueprint
                      </h3>
                      <p className="text-[11px] text-slate-500 font-sans">
                        Toggle details to inspect clues and forensic gear. Generate complete scripts for each script node.
                      </p>
                    </div>
                    <button 
                      onClick={clearAllSeries}
                      className="px-2.5 py-1 text-[10px] text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg border border-rose-500/20 transition-all flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3 h-3" /> Clear Series
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {outline.map((episode) => {
                      const isExpanded = !!expandedCards[episode.episodeNumber];
                      const script = episodeScripts[episode.episodeNumber];
                      const stats = getCharStats(script);

                      return (
                        <div 
                          key={episode.episodeNumber} 
                          className={`p-4 rounded-xl border transition-all ${
                            activeEpisodeNum === episode.episodeNumber 
                              ? "bg-indigo-950/20 border-indigo-500/50 shadow-lg shadow-indigo-900/10" 
                              : "bg-white/5 border-white/10 hover:border-white/20"
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-black/40 flex items-center justify-center text-xs font-mono font-bold text-cyan-400 border border-white/5">
                                {episode.episodeNumber}
                              </span>
                              <h4 className="text-sm font-semibold text-slate-200 line-clamp-1">{episode.title}</h4>
                            </div>
                            
                            <button 
                              onClick={() => toggleCard(episode.episodeNumber)}
                              className="p-1 hover:bg-white/5 rounded transition-colors text-slate-500 hover:text-slate-300"
                            >
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </button>
                          </div>

                          <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed font-sans">
                            {episode.plotSummary}
                          </p>

                          {/* ACCORDION CONTENTS */}
                          {isExpanded && (
                            <div className="mt-3.5 pt-3.5 border-t border-white/5 space-y-2 text-xs text-slate-300 font-sans">
                              <div>
                                <strong className="text-indigo-400 text-[10px] uppercase font-mono block">Forensic investigation Tools</strong>
                                <span className="text-slate-200 text-xs italic">{episode.techElement}</span>
                              </div>
                              <div>
                                <strong className="text-[#00D9FF] text-[10px] uppercase font-mono block">POV Focus</strong>
                                <span className="text-slate-200 text-xs">{episode.characterFocus}</span>
                              </div>
                              <div>
                                <strong className="text-purple-400 text-[10px] uppercase font-mono block">Crumb trail clues planted</strong>
                                <ul className="list-disc pl-4 space-y-1 text-slate-300 text-xs mt-1">
                                  {episode.crumbs.map((c, i) => (
                                    <li key={i}>{c}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          )}

                          {/* CARD FOOTER */}
                          <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between gap-2 flex-wrap">
                            {/* Script Status indicator */}
                            <div className={`px-2 py-1 text-[10px] rounded-md font-mono flex items-center gap-1 border ${stats.color}`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                              <span>{stats.label} {script ? `(${script.length.toLocaleString()} Chars)` : ""}</span>
                            </div>

                            <div className="flex gap-2">
                              {script && (
                                <button
                                  onClick={() => setActiveEpisodeNum(episode.episodeNumber)}
                                  className="px-2.5 py-1 bg-white/5 hover:bg-white/10 rounded-lg text-xs text-slate-300 transition-all font-semibold flex items-center gap-1 border border-white/5"
                                >
                                  <BookOpen className="w-3.5 h-3.5" /> Read
                                </button>
                              )}
                              
                              <button
                                onClick={() => generateEpisodeScript(episode.episodeNumber)}
                                disabled={isGeneratingEpisodeNum !== null}
                                className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg text-xs font-semibold text-white transition-all shadow shadow-indigo-950 flex items-center gap-1 border border-indigo-500/30 font-display"
                              >
                                {isGeneratingEpisodeNum === episode.episodeNumber ? (
                                  <RefreshCw className="w-3 h-3 animate-spin" />
                                ) : (
                                  <PenTool className="w-3.5 h-3.5 text-cyan-200" />
                                )}
                                {script ? "Rewrite" : "Draft Script"}
                              </button>
                            </div>
                          </div>

                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ACTIVE IMMERSIVE SCRIPT THEATRE VIEWPORT */}
                {activeEpisodeNum !== null && outline.find(e => e.episodeNumber === activeEpisodeNum) && (() => {
                  const ep = outline.find(e => e.episodeNumber === activeEpisodeNum)!;
                  const scriptText = episodeScripts[activeEpisodeNum] || "";
                  const count = scriptText.length;
                  const words = getWordCount(scriptText);
                  const stats = getCharStats(scriptText);

                  return (
                    <div className="mt-8 border-t border-white/10 pt-6 space-y-4">
                      <div className="flex justify-between items-start gap-4 border-b border-white/5 pb-4 flex-wrap">
                        <div>
                          <span className="text-[10px] font-bold text-indigo-400 tracking-wider uppercase">Active Episode Broadcaster Shell</span>
                          <h3 className="text-base font-bold text-slate-100 font-display">
                            Episode {ep.episodeNumber}: {ep.title}
                          </h3>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => setActiveEpisodeNum(null)}
                            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-xs font-medium border border-white/5 flex items-center gap-1"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" /> Minimize View
                          </button>
                          
                          <button
                            onClick={() => copyToClipboard(scriptText)}
                            disabled={!scriptText}
                            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-xs font-medium border border-white/5 flex items-center gap-1"
                          >
                            <Copy className="w-3.5 h-3.5 text-cyan-400" /> Copy
                          </button>

                          <button
                            onClick={() => expandScriptLength(activeEpisodeNum)}
                            disabled={!scriptText || isExpandingEpisodeNum !== null}
                            className="px-3 py-1.5 bg-[#00D9FF]/10 text-[#00D9FF] hover:bg-[#00D9FF]/20 border border-[#00D9FF]/20 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all animate-pulse-slow"
                          >
                            {isExpandingEpisodeNum === activeEpisodeNum ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                            )}
                            Enrich (Atmospheric Expand)
                          </button>
                        </div>
                      </div>

                      {/* GUIDELINE RANGE BAR */}
                      <div className="p-3 bg-black/40 rounded-xl border border-white/5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div className="space-y-1">
                          <span className="text-slate-500 block text-[10px]">Live Word Metric</span>
                          <span className="text-slate-200 font-mono font-bold text-sm">{words.toLocaleString()} Words</span>
                        </div>
                        <div className="space-y-1">
                          <span className="text-slate-500 block text-[10px]">Broadcast Script Target</span>
                          <span className="text-slate-200 font-mono font-bold text-xs block">18,000 to 19,000 Characters</span>
                        </div>
                        <div className="space-y-1">
                          <span className="text-slate-500 block text-[10px]">Active Character Length status</span>
                          <span className={`px-2 py-0.5 text-xs font-mono rounded font-medium border inline-block ${stats.color}`}>
                            {count.toLocaleString()} Chars ({stats.label})
                          </span>
                        </div>
                      </div>

                      {/* EDITABLE SCRIPT COMPONENT AREA */}
                      <div className="relative">
                        <textarea
                          value={scriptText}
                          onChange={(e) => handleManualScriptChange(activeEpisodeNum, e.target.value)}
                          placeholder="No script text drafted yet. Click 'Draft Script' to construct the complete mystery narrative."
                          className="w-full h-96 bg-black/60 text-slate-200 p-4 rounded-xl border border-white/10 text-xs font-mono leading-relaxed outline-none focus:border-indigo-500"
                        />
                        <div className="absolute bottom-2.5 right-3 px-2 py-0.5 bg-black/75 text-[10px] text-slate-500 font-mono rounded border border-white/5">
                          EPISODE {activeEpisodeNum} MANUAL STORY ENGINE EDITOR
                        </div>
                      </div>

                      {/* THEME CRUMBS RECAP PANEL */}
                      <div className="p-4 bg-white/5 border border-white/5 rounded-2xl flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                        <div className="space-y-1 max-w-lg">
                          <span className="text-[10px] font-bold text-[#00D9FF] tracking-wider uppercase block">Crumb Triangulation Verification</span>
                          <p className="text-xs text-slate-400">
                            Ensure you feature elements of the target clue: <strong className="text-slate-200">"{ep.crumbs[0]}"</strong> with geolocated forensics gear (<strong className="text-indigo-300">{ep.techElement}</strong>).
                          </p>
                        </div>
                        <button
                          onClick={() => generateEpisodeScript(activeEpisodeNum)}
                          className="px-3.5 py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white font-semibold text-xs rounded-xl flex items-center gap-1 shadow-md shadow-indigo-950 border border-indigo-400/30 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Re-Draft Fresh Output
                        </button>
                      </div>

                    </div>
                  );
                })()}

              </div>
            )}

          </div>

        </div>

      </main>

      {/* FOOTER METRICS AND METADATA */}
      <footer className="mt-auto h-12 border-t border-white/5 bg-[#05080f] px-4 md:px-8 flex items-center justify-between text-[11px] text-slate-500 relative z-10 shrink-0">
        <div className="flex gap-4 md:gap-6">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>SYSTEM DIRECTIVES CONFIRMED</span>
          </div>
          <div className="hidden md:flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
            <span>TARGET RANGE ENGINE: OK</span>
          </div>
        </div>
        <div className="flex gap-4">
          <span>Active User: {config.provider.toUpperCase()} ENGINE</span>
          <span>© 2026 The Crumb Trail</span>
        </div>
      </footer>
    </div>
  );
}
