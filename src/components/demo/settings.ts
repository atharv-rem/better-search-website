import googleLogo from "../../assets/logos/google-search.svg?url";
import bingLogo from "../../assets/logos/bing.svg?url";
import duckDuckGoLogo from "../../assets/logos/duckduckgo.svg?url";
import braveLogo from "../../assets/logos/brave.svg?url";
import openAiLogo from "../../assets/logos/openai.svg?url";
import anthropicLogo from "../../assets/logos/anthropic.svg?url";
import perplexityLogo from "../../assets/logos/perplexity.svg?url";

// The search engines the web-search menu offers (lib/settings.ts and
// lib/engine-logos.ts in the app).

export const SEARCH_ENGINES = [
  { id: "google", name: "Google", url: "https://www.google.com/search?q=%s", logo: googleLogo },
  { id: "bing", name: "Bing", url: "https://www.bing.com/search?q=%s", logo: bingLogo },
  { id: "duckduckgo", name: "DuckDuckGo", url: "https://duckduckgo.com/?q=%s", logo: duckDuckGoLogo },
  { id: "brave", name: "Brave Search", url: "https://search.brave.com/search?q=%s", logo: braveLogo },
  // Assistants: the search is asked as a question.
  { id: "google-ai", name: "Google AI Mode", url: "https://www.google.com/search?udm=50&q=%s", logo: googleLogo, ask: true },
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/?q=%s", logo: openAiLogo, ask: true, mono: true },
  { id: "claude", name: "Claude", url: "https://claude.ai/new?q=%s", logo: anthropicLogo, ask: true },
  { id: "perplexity", name: "Perplexity", url: "https://www.perplexity.ai/search?q=%s", logo: perplexityLogo, ask: true },
] as const;

export type SearchEngineId = (typeof SEARCH_ENGINES)[number]["id"];

export const engineOf = (id: SearchEngineId) => SEARCH_ENGINES.find((e) => e.id === id) ?? SEARCH_ENGINES[0];

export function webSearchUrl(engine: SearchEngineId, text: string) {
  return engineOf(engine).url.split("%s").join(encodeURIComponent(text));
}

/** The web search row's text: an assistant is asked, an engine is searched by name. */
export function webSearchLabel(engine: SearchEngineId, text: string) {
  const e = engineOf(engine);
  if ("ask" in e) return text ? `Ask ${e.name}` : `Type something to ask ${e.name}`;
  return text ? `Search on ${e.name}` : `Type something to search on ${e.name}`;
}
