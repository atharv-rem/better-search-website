import type { ClipItem } from "./types";

// The demo's clipboard history: what a person might have copied today. In the
// app it's kept encrypted on the PC and searched by the Go backend.

const MIN = 60_000;
const HOUR = 60 * MIN;

type Seed = Pick<ClipItem, "kind" | "preview" | "keywords" | "pinned"> & { agoMs: number };

const SEEDS: Seed[] = [
  { kind: "text", preview: "alex.morgan@example.com", keywords: "my email", pinned: true, agoMs: 3 * 24 * HOUR },
  { kind: "text", preview: "https://github.com/atharv-rem/better-search/releases/latest", keywords: "", pinned: true, agoMs: 26 * HOUR },
  { kind: "text", preview: "Thanks for the quick reply! I'll send the revised invoice over by Friday.", keywords: "", pinned: false, agoMs: 4 * MIN },
  {
    kind: "files",
    preview: "C:\\Users\\you\\Documents\\Resumes\\Resume.pdf\nC:\\Users\\you\\Documents\\Resumes\\Cover_Letter.docx",
    keywords: "job application",
    pinned: false,
    agoMs: 21 * MIN,
  },
  { kind: "text", preview: "SELECT * FROM files WHERE name LIKE 'report%' ORDER BY modified_at DESC;", keywords: "sql", pinned: false, agoMs: 55 * MIN },
  { kind: "text", preview: "Agenda: roadmap review, launch checklist, open questions", keywords: "", pinned: false, agoMs: 2 * HOUR },
  { kind: "text", preview: "#0A0A0A", keywords: "brand black", pinned: false, agoMs: 5 * HOUR },
  { kind: "files", preview: "C:\\Users\\you\\Pictures\\Screenshots\\Screenshot 2025-10-12.png", keywords: "", pinned: false, agoMs: 7 * HOUR },
  { kind: "text", preview: "npm run build && npm run preview", keywords: "", pinned: false, agoMs: 9 * HOUR },
  { kind: "text", preview: "The quick brown fox jumps over the lazy dog", keywords: "", pinned: false, agoMs: 30 * HOUR },
];

export function makeClips(): ClipItem[] {
  const now = Date.now();
  return SEEDS.map((s, i) => {
    const lines = s.preview.split("\n").length;
    return {
      id: i + 1,
      kind: s.kind,
      preview: s.preview,
      keywords: s.keywords,
      pinned: s.pinned,
      created: now - s.agoMs,
      used: now - s.agoMs,
      chars: s.preview.length,
      lines,
    };
  });
}

/** The history for what's typed (every word in the text or keywords), pinned
 *  clips first, then newest first, up to `limit`. */
export function searchClips(clips: ClipItem[], text: string, limit: number): ClipItem[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return clips
    .filter((c) => {
      const hay = `${c.preview} ${c.keywords}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.used - a.used)
    .slice(0, limit);
}
