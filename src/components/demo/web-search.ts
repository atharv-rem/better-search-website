import exaLogo from "../../assets/logos/exa.svg?url";

// Web search with a provider's key, as the app does it (lib/web-search.ts). The
// demo has no key to use and no network call to make: it answers from here.

export const PROVIDERS = [{ id: "exa", name: "Exa", logo: exaLogo }] as const;
export type Provider = (typeof PROVIDERS)[number];
export type ProviderId = Provider["id"];

export function providerOf(id: string): Provider | null {
  return PROVIDERS.find((p) => p.id === id) ?? null;
}

export interface WebResult {
  title: string;
  url: string;
  snippet: string;
}

const titleCase = (text: string) => text.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Made-up results for any query, on made-up (.example) sites, so the demo
 *  neither quotes nor links a real page. */
export function mockWebSearch(query: string): Promise<WebResult[]> {
  const q = query.trim();
  const slug = encodeURIComponent(q.toLowerCase().replace(/\s+/g, "-"));
  const results: WebResult[] = [
    {
      title: `${titleCase(q)} - Encyclopedia`,
      url: `https://encyclopedia.example/wiki/${slug}`,
      snippet: `${titleCase(q)} explained: what it is, where it comes from and why people look it up.`,
    },
    {
      title: `The complete guide to ${q}`,
      url: `https://daily-guide.example/guides/${slug}`,
      snippet: `Everything we know about ${q}, in plain language, with step-by-step examples.`,
    },
    {
      title: `What's the best way to handle ${q}? : r/askanything`,
      url: `https://forum.example/r/askanything/${slug}`,
      snippet: `Hundreds of replies from people who have tried ${q} and what they would do differently.`,
    },
    {
      title: `${titleCase(q)}: 12 things worth knowing`,
      url: `https://notes.example/${slug}`,
      snippet: `A short list of the things that matter most about ${q}, updated this year.`,
    },
    {
      title: `${titleCase(q)} compared`,
      url: `https://compare.example/${slug}`,
      snippet: `Side-by-side notes on ${q}: what each option is good at and where it falls short.`,
    },
  ];
  // The provider's answer takes a moment, as a real one does.
  return new Promise((resolve) => setTimeout(() => resolve(results), 650));
}
