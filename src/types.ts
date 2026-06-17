export interface EpisodeOutline {
  episodeNumber: number;
  title: string;
  plotSummary: string;
  crumbs: string[];
  techElement: string;
  characterFocus: string;
}

export type LLMProvider = "gemini" | "openrouter" | "ollama";

export interface ProviderConfig {
  provider: LLMProvider;
  apiKey: string;
  model: string;
  ollamaUrl: string;
  temperature: number;
}

export interface SeriesMetadata {
  totalCharacters: number;
  episodesGenerated: number[];
  lastUpdated: string;
  theme: string;
}

export interface AppState {
  seriesTheme: string;
  outline: EpisodeOutline[];
  episodeScripts: Record<number, string>;
  config: ProviderConfig;
  metadata: SeriesMetadata;
}

export interface PredefinedModel {
  id: string;
  name: string;
}

export interface ModelCollection {
  gemini: PredefinedModel[];
  openrouter: PredefinedModel[];
  ollama: PredefinedModel[];
}
