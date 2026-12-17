import type { SearchResult } from "./types";

/** A window as Alt+Tab lists it (snap.rs `OpenWindow`). */
export interface OpenWindow {
  /** The window's handle. */
  id: number;
  title: string;
  /** The program behind it, for its icon; "" when unreadable. */
  exe: string;
}

/** An app as the Start menu lists it (snap.rs `InstalledApp`). */
export interface InstalledApp {
  /** Its id in the Apps folder, which launches it. */
  id: string;
  name: string;
}

/** What goes in a zone: an open window, or an app launched or a file opened
 *  for it. */
export type SnapPick =
  | { kind: "window"; window: OpenWindow }
  | { kind: "app"; app: InstalledApp }
  | { kind: "file"; file: SearchResult };

export const pickKey = (p: SnapPick) =>
  p.kind === "window" ? `window:${p.window.id}` : p.kind === "app" ? `app:${p.app.id}` : `file:${p.file.path}`;

/** Part of the screen, as fractions of its work area (0 to 1). */
export interface Zone {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapLayout {
  name: string;
  /** In reading order, which ArrowLeft/Right walks. */
  zones: Zone[];
}

const zone = (x: number, y: number, width: number, height: number): Zone => ({ x, y, width, height });

/** Every layout the snap mode offers, in the order of the row above the bar:
 *  Windows' own Snap Layouts (Win+Z), in its order and proportions. */
export const LAYOUTS: SnapLayout[] = [
  { name: "Halves", zones: [zone(0, 0, 0.5, 1), zone(0.5, 0, 0.5, 1)] },
  { name: "Wide and narrow", zones: [zone(0, 0, 0.6, 1), zone(0.6, 0, 0.4, 1)] },
  {
    name: "Half and two quarters",
    zones: [zone(0, 0, 0.5, 1), zone(0.5, 0, 0.5, 0.5), zone(0.5, 0.5, 0.5, 0.5)],
  },
  {
    name: "Quarters",
    zones: [zone(0, 0, 0.5, 0.5), zone(0.5, 0, 0.5, 0.5), zone(0, 0.5, 0.5, 0.5), zone(0.5, 0.5, 0.5, 0.5)],
  },
];

/** "C:\…\Code.exe" -> "Code". */
export function programName(exe: string) {
  return exe.slice(exe.lastIndexOf("\\") + 1).replace(/\.exe$/i, "");
}

/** Windows whose title or program contains what's typed. */
export function filterWindows(windows: OpenWindow[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return windows;
  return windows.filter((w) => w.title.toLowerCase().includes(q) || programName(w.exe).toLowerCase().includes(q));
}

/** Apps listed under the windows once something is typed. */
const APPS_SHOWN = 20;

/** How an app's name matches `q` (lower-cased): 0 it starts with it, 1 a word
 *  in it does, 2 it's somewhere inside; -1 not at all. */
function appRank(name: string, q: string) {
  const n = name.toLowerCase();
  if (n.startsWith(q)) return 0;
  if (n.split(/[\s\-_.]+/).some((word) => word.startsWith(q))) return 1;
  return n.includes(q) ? 2 : -1;
}

/** Apps whose name contains what's typed: names that start with it first,
 *  then a word in them that does. None while nothing is typed. */
export function filterApps(apps: InstalledApp[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return apps
    .map((app) => ({ app, rank: appRank(app.name, q) }))
    .filter((a) => a.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, APPS_SHOWN)
    .map((a) => a.app);
}

/** Apps listed above the files in a search. */
const APPS_IN_SEARCH = 3;

/** The apps a file search lists first: only names that start with what's
 *  typed, or have a word that does ("code" finds Visual Studio Code), so an
 *  app doesn't push files down for a word that's merely inside its name. An
 *  exact name leads, then shorter names. */
export function appsMatching(apps: InstalledApp[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return apps
    .map((app) => ({ app, rank: appRank(app.name, q), exact: app.name.toLowerCase() === q }))
    .filter((a) => a.rank === 0 || a.rank === 1)
    .sort((a, b) => Number(b.exact) - Number(a.exact) || a.rank - b.rank || a.app.name.length - b.app.name.length)
    .slice(0, APPS_IN_SEARCH)
    .map((a) => a.app);
}

/** The windows the demo pretends are open, as Alt+Tab would list them. */
const WINDOWS: OpenWindow[] = [
  { id: 1, title: "Inbox (3) - Gmail - Google Chrome", exe: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" },
  { id: 2, title: "App.tsx - better-search - Visual Studio Code", exe: "C:\\Users\\you\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe" },
  { id: 3, title: "Q3_Report.pptx - PowerPoint", exe: "C:\\Program Files\\Microsoft Office\\root\\Office16\\POWERPNT.EXE" },
  { id: 4, title: "Spotify Premium", exe: "C:\\Users\\you\\AppData\\Roaming\\Spotify\\Spotify.exe" },
  { id: 5, title: "Documents", exe: "C:\\Windows\\explorer.exe" },
  { id: 6, title: "Windows Terminal", exe: "C:\\Program Files\\WindowsApps\\WindowsTerminal.exe" },
];

export function openWindows() {
  return Promise.resolve(WINDOWS);
}

export function installedApps() {
  return Promise.resolve(MOCK_APPS);
}

/** The Start menu apps of the demo's made-up PC. */
export const MOCK_APPS: InstalledApp[] = [
  "Visual Studio Code",
  "Google Chrome",
  "Microsoft Edge",
  "Firefox",
  "Brave",
  "Spotify",
  "Discord",
  "Slack",
  "Notion",
  "Obsidian",
  "Figma",
  "Notepad",
  "Calculator",
  "Settings",
  "File Explorer",
  "Windows Terminal",
  "Paint",
  "Photos",
  "Word",
  "Excel",
  "PowerPoint",
  "Steam",
  "Zoom",
  "VLC media player",
  "OBS Studio",
].map((name) => ({ id: `demo.${name.toLowerCase().replace(/\W+/g, "-")}`, name }));
