import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ArrowSquareOutIcon, CaretDownIcon, CheckIcon, ClockCounterClockwiseIcon } from "./phosphor";
import { GearNavIcon, RamNavIcon } from "./window-icons";
import { GlobalSearchIcon } from "./global-search-icon";
import { TimeIcon } from "./stat-icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu";
import { SearchBox } from "./search-box";
import { PreviewPanel } from "./preview-panel";
import { ROW_ACTIONS, SearchResults, type RowAction } from "./search-results";
import { WebResults, siteOf } from "./web-results";
import { StreamedReply } from "./streamed-reply";
import { TypeFilter } from "./type-filter";
import { ModePills, SEARCH_MODES, type SearchMode } from "./mode-pills";
import { FALLBACK_BELOW, FALLBACKS, FallbackRows, type Fallback } from "./fallback-rows";
import { ClipboardList, type ClipAction } from "./clipboard-list";
import { SnapHeader, WindowList } from "./snap-picker";
import { useSnap } from "./use-snap";
import { countGroups, groupOf, type FileGroup } from "./file-groups";
import { cn } from "./cn";
import { panelShadow } from "./surface";
import { calcQueryOf, calculate, urlOf } from "./calc";
import { askMock, AI_PROVIDER, type AiSource } from "./ai";
import { makeClips, searchClips } from "./clips";
import { SEARCH_ENGINES, engineOf, webSearchLabel, webSearchUrl, type SearchEngineId } from "./settings";
import { PROVIDERS, mockWebSearch, providerOf, type ProviderId, type WebResult } from "./web-search";
import { DEFAULT_BROWSER, MOCK_BROWSERS, mockSearch, mockSearchContent, withApps } from "./mock-backend";
import { MOCK_RECENT_SEARCHES } from "./mock-data";
import type { ClipItem, SearchResult } from "./types";

// The app's search window (App.tsx in atharv-rem/better-search), running on a
// mock drive, a mock clipboard and a scripted AI. What a window manager or the
// Tauri shell did there (hiding the window, opening a file, sizing the window
// to its content) is a toast or a layout rule here; everything inside the
// window is the app's own.

const SEARCH_DEBOUNCE_MS = 100;

/** Recent searches listed: file searches under the empty search box, web
 *  searches under the web-search row while nothing is typed in Web. */
const RECENT_SHOWN = 5;

/** Recent web searches are kept as "/cats", which marks them apart from the
 *  file searches in the one list. */
const RECENT_WEB_PREFIX = "/";

/** Every icon in the web-search row and its browser menu, in pixels. */
const ROW_ICON_SIZE = 16;

/** The web-search row (p-3 around a 16px line), above a provider's results. */
const WEB_ROW_HEIGHT = 40;

/** Search results listed before the list scrolls, and the size of one row.
 *  The app lists six on a tall screen. */
const RESULT_ROWS = 6;
const RESULT_ROW = 36;
const RESULTS_PADDING = 12;
const RESULTS_MAX_HEIGHT = RESULT_ROWS * RESULT_ROW + RESULTS_PADDING;

/** The search-time and memory pills just above the bar: same padding, same
 *  height. */
const statPill = "flex h-5 items-center gap-1 rounded-md bg-black/(--bar-alpha) px-2";
const statPillShadow = "0 0 0 1px rgb(255 255 255 / 0.1)";

/** The square preview above the bar, in CSS pixels. */
const PREVIEW_SIZE = 112;

/** Where the bar sits: the whole stack (pills and preview, bar, mode pills,
 *  type filters and a full list of results) centred in the demo, as the app
 *  centres it on screen. */
const ABOVE_BAR = PREVIEW_SIZE + 8;
const BAR_HEIGHT = 72;
/** The mode pills row, the type filter row and the gaps around them. */
const BAR_TO_RESULTS = 33 + 32 + 7;
const STACK_HEIGHT = ABOVE_BAR + BAR_HEIGHT + BAR_TO_RESULTS + RESULTS_MAX_HEIGHT;
/** The demo is scaled up (--demo-scale, in global.css) around the bar's top
 *  edge, so the bar's place scales with it to keep the stack centred. */
const BAR_TOP = `calc(50% - ${STACK_HEIGHT / 2 - ABOVE_BAR}px * var(--demo-scale))`;

const focusSearch = (root: HTMLElement | null) => root?.querySelector("textarea")?.focus({ preventScroll: true });

/** A search engine's or provider's logo, on a white tile. */
function LogoTile({ src }: { src: string }) {
  return (
    <span className="grid size-4 shrink-0 place-items-center rounded-[4px] bg-white">
      <img src={src} alt="" className="size-3 object-contain" draggable={false} />
    </span>
  );
}

/** What the demo plays on hover, scene after scene and round again: each
 *  shows one of the search's modes. */
interface Scene {
  mode: SearchMode;
  text: string;
  /** Step down to this result (the preview follows), then click it. */
  pick?: number;
  /** Press Enter once typed. */
  submit?: boolean;
  /** Stay on the finished screen this long, in ms. */
  hold: number;
}
const TOUR: Scene[] = [
  { mode: "files", text: "report", pick: 2, hold: 2200 },
  { mode: "files", text: "128*3.5=", hold: 2400 },
  { mode: "web", text: "best coffee near me", submit: true, hold: 3000 },
  { mode: "ai", text: "how can it be so fast?", submit: true, hold: 7000 },
  { mode: "inside", text: "invoice", hold: 2600 },
  { mode: "clipboard", text: "", pick: 1, hold: 2600 },
];
const AUTOPLAY_TYPE_MS = 80;

const abortable = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });

/** The app's memory reading: unknown for the first moments after opening, then
 *  a number. In the demo the number is made up (it sits where the app's own
 *  sits, around 14 MB, and drifts a little). */
function useMemoryUsage() {
  const [mb, setMb] = useState<number | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    const first = setTimeout(() => {
      setMb(14);
      timer = setInterval(() => setMb(13 + Math.floor(Math.random() * 3)), 3000);
    }, 1200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return mb;
}

/** A web search with the search provider, for the query it was for. */
type WebState =
  | { kind: "idle" }
  | { kind: "loading"; query: string }
  | { kind: "done"; query: string; results: WebResult[] };

/** An answer from the AI, for the question it was for. `id` tells asking the
 *  same question again from the first time. */
interface AiState {
  id: number;
  question: string;
  /** "reading": the web, or waiting for the first word. */
  phase: "reading" | "streaming" | "done";
  answer: string;
  sources: AiSource[];
}

const FALLBACK_NOTE = "· the app would close the window now";

export default function AppDemo() {
  const memoryMb = useMemoryUsage();
  const [searchMs, setSearchMs] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  // What the bar searches, chosen with the pills under it (or Tab).
  const [mode, setMode] = useState<SearchMode>("files");
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const [results, setResults] = useState<SearchResult[]>([]);
  // The query `results` came from; until the newest one's are in, the
  // fallback rows wait rather than judge it by the last query's.
  const [resultsFor, setResultsFor] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<FileGroup | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  // Newest first.
  const [recent, setRecent] = useState<string[]>(MOCK_RECENT_SEARCHES);
  const queryRef = useRef(query);
  queryRef.current = query;
  const searchRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchSeq = useRef(0);
  const autoplay = useRef<AbortController | null>(null);
  // Renames and deletes stick for the visit, so a search finds them as they are.
  const [renames, setRenames] = useState<Record<number, string>>({});
  const [deleted, setDeleted] = useState<Set<number>>(() => new Set());

  // The "settings" the demo is signed in with: Google in the browser, Exa for
  // results here, Gemini for questions.
  const [savedBrowser, setSavedBrowser] = useState(DEFAULT_BROWSER.id);
  const [engine, setEngine] = useState<SearchEngineId>("google");
  const [savedProvider, setSavedProvider] = useState<ProviderId | "browser">("exa");
  const browsers = MOCK_BROWSERS;
  const browser = browsers.find((b) => b.id === savedBrowser) ?? DEFAULT_BROWSER;
  const provider = savedProvider === "browser" ? null : providerOf(savedProvider);
  const keyedProviders = PROVIDERS.map((p) => p.id);
  const aiProvider = AI_PROVIDER;

  const webQuery = mode === "web" ? query.trim() : null;
  const contentQuery = mode === "inside" ? query.trim() : null;
  const aiQuery = mode === "ai" ? query.trim() : null;
  const calcQuery = mode === "files" ? calcQueryOf(query) : null;
  // A typed URL opens the site instead of searching files or the web for it.
  const urlQuery = webQuery !== null ? urlOf(webQuery) : mode === "files" && calcQuery === null ? urlOf(query) : null;
  const clipMode = mode === "clipboard";

  const recentFiles = useMemo(() => recent.filter((q) => !q.startsWith(RECENT_WEB_PREFIX)).slice(0, RECENT_SHOWN), [recent]);
  const recentWeb = useMemo(() => recent.filter((q) => q.startsWith(RECENT_WEB_PREFIX)).slice(0, RECENT_SHOWN), [recent]);
  // Listed while nothing is typed in Web; ArrowDown moves into the list.
  const showRecentWeb = webQuery === "" && recentWeb.length > 0;
  const [recentWebActive, setRecentWebActive] = useState<number | null>(null);
  useEffect(() => {
    if (!showRecentWeb) setRecentWebActive(null);
  }, [showRecentWeb]);
  // File searches are listed the same way, in a panel under the empty box.
  const showRecentFiles = mode === "files" && query === "" && recentFiles.length > 0;
  const [recentFilesActive, setRecentFilesActive] = useState<number | null>(null);
  useEffect(() => {
    if (!showRecentFiles) setRecentFilesActive(null);
  }, [showRecentFiles]);

  // --- Web search with the provider ----------------------------------------
  const [webState, setWebState] = useState<WebState>({ kind: "idle" });
  const [webActive, setWebActive] = useState<number | null>(null);
  const webSeq = useRef(0);
  // Results are for the query they were searched with; typing on hides them.
  const webShown = provider && webState.kind !== "idle" && webState.query === webQuery ? webState : null;
  const webResults = webShown?.kind === "done" ? webShown.results : [];

  // --- Ask AI ---------------------------------------------------------------
  const [aiState, setAiState] = useState<AiState | null>(null);
  const aiSeq = useRef(0);
  const stopAi = useRef<(() => void) | null>(null);
  // Typing on hides the answer; an unfinished one stops, as it costs.
  const aiShown = aiState && aiState.question === aiQuery ? aiState : null;
  useEffect(() => {
    if (aiState && !aiShown && aiState.phase !== "done") {
      aiSeq.current++;
      stopAi.current?.();
      setAiState(null);
    }
  }, [aiState, aiShown]);
  useEffect(() => () => stopAi.current?.(), []);

  // --- Calculator -----------------------------------------------------------
  const calcAnswer = useMemo(() => (calcQuery ? calculate(calcQuery) : null), [calcQuery]);

  // --- Clipboard ------------------------------------------------------------
  const [clips, setClips] = useState<ClipItem[]>(makeClips);
  const [clipActive, setClipActive] = useState<number | null>(null);
  const [clipEditing, setClipEditing] = useState<number | null>(null);
  const shownClips = useMemo(() => (clipMode ? searchClips(clips, query.trim(), 100) : []), [clipMode, clips, query]);
  // Highlight the first clip for each new search of the history.
  useEffect(() => {
    setClipEditing(null);
    setClipActive(clipMode ? 0 : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clipMode, query]);
  useEffect(() => {
    if (clipMode) setSearchMs(1);
    else if (mode !== "files" && mode !== "inside") setSearchMs(null);
  }, [clipMode, mode, query]);

  // --- Snap windows (Alt + W) ----------------------------------------------
  const [snapMode, setSnapMode] = useState(false);
  const [shownAt, setShownAt] = useState(0);
  const say = useCallback((text: string) => setToast({ id: Date.now(), text }), []);
  const snap = useSnap(snapMode, shownAt, (layout, picks) => {
    const placed = picks.filter(Boolean).length;
    say(`Snapped ${placed} ${placed === 1 ? "window" : "windows"} into “${layout.name}” ${FALLBACK_NOTE}`);
  });
  const toggleSnap = (on: boolean) => {
    setSnapMode(on);
    setShownAt(Date.now());
    if (!on) focusSearch(searchRef.current);
  };
  useEffect(() => {
    if (snapMode) focusSearch(searchRef.current);
  }, [snapMode]);

  // --- File results ---------------------------------------------------------
  const groups = useMemo(() => countGroups(results), [results]);
  // A new search may have no results of the chosen type: show everything then.
  const activeFilter = typeFilter && groups.some((g) => g.id === typeFilter) ? typeFilter : null;
  const visible = useMemo(
    () => (activeFilter ? results.filter((r) => groupOf(r) === activeFilter) : results),
    [results, activeFilter]
  );
  // A file search that finds little offers to ask the AI or search the web
  // instead, in rows under the results: the arrows go on into them.
  const fallbackText = query.trim();
  const showFallbacks =
    mode === "files" &&
    calcQuery === null &&
    urlQuery === null &&
    fallbackText !== "" &&
    resultsFor === query &&
    results.length < FALLBACK_BELOW;
  const rowCount = visible.length + (showFallbacks ? FALLBACKS.length : 0);
  const fallbackActive =
    showFallbacks && activeIndex !== null && activeIndex >= visible.length ? activeIndex - visible.length : null;

  // The active row's rename and delete buttons: which one ArrowRight has moved
  // onto (an index into ROW_ACTIONS), the result being renamed in its row
  // (always the active one), and why the last rename failed.
  const [rowAction, setRowAction] = useState<number | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const renamingIdRef = useRef(renamingId);
  renamingIdRef.current = renamingId;
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null);
  useEffect(() => {
    setRowAction(null);
    setRowError(null);
    // Another row now: its buttons would act on that row, not the one being
    // renamed. The name box goes, and typing goes back to the search box.
    if (renamingIdRef.current !== null) {
      setRenamingId(null);
      focusSearch(searchRef.current);
    }
  }, [activeIndex, visible]);

  /** Keeps `text` as a recent search, a web one if `web`: called once
   *  something came of it. */
  const remember = useCallback((text: string, web = false) => {
    let t = text.trim();
    if (!t) return;
    if (web) t = RECENT_WEB_PREFIX + t;
    // Would read back as a web search.
    else if (t.startsWith(RECENT_WEB_PREFIX)) return;
    setRecent((r) => [t, ...r.filter((q) => q !== t)]);
  }, []);

  // The shell would hide the window after opening something; the demo says so.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Search as you type, once typing pauses for SEARCH_DEBOUNCE_MS. Only the
  // newest request's answer is shown.
  useEffect(() => {
    const seq = ++searchSeq.current;
    const inside = mode === "inside" ? query.trim() : null;
    const other = mode === "web" || mode === "ai" || mode === "clipboard" || calcQueryOf(query) !== null || urlOf(query) !== null;
    if (!query.trim() || (inside === null && other)) {
      if (mode !== "clipboard") setSearchMs(null);
      setResults([]);
      setActiveIndex(null);
      return;
    }
    const timer = setTimeout(() => {
      const started = performance.now();
      const found = inside === null ? withApps(mockSearch(query, 60), query, 50) : mockSearchContent(inside, 50);
      const r = found.filter((f) => !deleted.has(f.id)).map((f) => (renames[f.id] ? { ...f, name: renames[f.id] } : f));
      if (seq !== searchSeq.current) return;
      setSearchMs(Math.max(1, Math.round(performance.now() - started)));
      setResults(r);
      setResultsFor(query);
      // A file search with nothing found highlights its first fallback row.
      setActiveIndex(r.length || inside === null ? 0 : null);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // The renames and deletes apply to the next search, not to this one in flight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, mode]);

  const openResult = useCallback(
    (r: SearchResult, reveal: boolean) => {
      // Only file searches come back from the recent list.
      if (modeRef.current === "files") remember(queryRef.current);
      say(
        r.type === "app"
          ? `Opening ${r.name} ${FALLBACK_NOTE}`
          : reveal
            ? `Showing ${r.name} in Explorer ${FALLBACK_NOTE}`
            : `Opening ${r.name} ${FALLBACK_NOTE}`
      );
    },
    [remember, say]
  );

  const switchMode = (m: SearchMode) => {
    setMode(m);
    focusSearch(searchRef.current);
  };

  // --- Row actions: rename and delete --------------------------------------
  const startRename = (r: SearchResult) => {
    setRowError(null);
    setRenamingId(r.id);
    setRowAction(ROW_ACTIONS.indexOf("rename"));
  };
  const cancelRename = () => {
    setRenamingId(null);
    setRowError(null);
    setRowAction((a) => (a === ROW_ACTIONS.indexOf("rename") ? null : a));
  };
  const leaveRename = (to: "row" | "delete") => {
    // First: the box's blur cancels the rename, and what's set after wins.
    focusSearch(searchRef.current);
    setRenamingId(null);
    setRowError(null);
    setRowAction(to === "delete" ? ROW_ACTIONS.indexOf("delete") : null);
  };
  const submitRename = (r: SearchResult, name: string) => {
    if (name === r.name) return leaveRename("row");
    if (!name) {
      setRowError({ id: r.id, message: "A file name can't be empty." });
      return;
    }
    setRenames((m) => ({ ...m, [r.id]: name }));
    setResults((rs) => rs.map((x) => (x.id === r.id ? { ...x, name } : x)));
    leaveRename("row");
  };
  const deleteResult = (r: SearchResult) => {
    const left = visible.length - 1;
    setDeleted((d) => new Set(d).add(r.id));
    setResults((rs) => rs.filter((x) => x.id !== r.id));
    // The row below moves up into its place; the last one's is above.
    setActiveIndex((i) => (i === null || left === 0 ? null : Math.min(i, left - 1)));
    say(`Moved ${r.name} out of the demo's drive (nothing on your PC is touched)`);
  };
  const runRowAction = (r: SearchResult, action: RowAction) => {
    if (r.type === "app") return;
    if (action === "rename") startRename(r);
    else deleteResult(r);
  };

  // --- Web search ------------------------------------------------------------
  /** A search with the provider: its results show here. Only on Enter, as in
   *  the app, where every search uses the user's credits. */
  const searchProvider = (text: string) => {
    if (!provider || !text) return;
    const seq = ++webSeq.current;
    setWebState({ kind: "loading", query: text });
    mockWebSearch(text).then((found) => {
      if (seq !== webSeq.current) return;
      setWebState({ kind: "done", query: text, results: found });
      setWebActive(found.length ? 0 : null);
    });
  };

  const openInBrowser = (url: string) => window.open(url, "_blank", "noopener,noreferrer");
  const searchInBrowser = (text: string) => {
    openInBrowser(webSearchUrl(engine, text));
    say(`Searching ${engineOf(engine).name} in ${browser.name} ${FALLBACK_NOTE}`);
  };
  /** A result or source the app opens in the browser. The demo's are made up,
   *  so there is nothing to open. */
  const openWebResult = (r: { url: string }) => say(`Opening ${siteOf(r.url)} in ${browser.name} ${FALLBACK_NOTE}`);

  const openTypedUrl = () => {
    if (urlQuery === null) return;
    remember(webQuery ?? query, webQuery !== null);
    openInBrowser(urlQuery);
    say(`Opening ${siteOf(urlQuery)} in ${browser.name} ${FALLBACK_NOTE}`);
  };

  /** Runs a recent web search again, as Enter on it would. */
  const runRecentWeb = (text: string) => {
    const q = text.slice(RECENT_WEB_PREFIX.length);
    if (!q) return;
    setMode("web");
    setQuery(q);
    remember(q, true);
    const url = urlOf(q);
    if (url) openInBrowser(url);
    else if (provider) searchProvider(q);
    else searchInBrowser(q);
  };

  /** Fills a recent file search into the box, which searches it. */
  const runRecentFile = (text: string) => {
    setQuery(text);
    focusSearch(searchRef.current);
  };

  const chooseBrowser = (id: string) => setSavedBrowser(id);
  const cycleBrowser = (back: boolean) => {
    const at = browsers.findIndex((b) => b.id === browser.id);
    chooseBrowser(browsers[(at + (back ? -1 : 1) + browsers.length) % browsers.length].id);
  };
  /** The web-search menu's other half: an engine opens the search in the
   *  browser, a provider shows its results here. */
  const chooseWebSource = (source: { engine: SearchEngineId } | { provider: ProviderId }) => {
    if ("engine" in source) {
      setEngine(source.engine);
      setSavedProvider("browser");
    } else setSavedProvider(source.provider);
  };
  /** ArrowDown in the web-search row: the next of the menu's left column, the
   *  browsers and then the providers with a key; ArrowUp goes back. */
  const cycleWebTarget = (back: boolean) => {
    const targets = [...browsers.map((b) => ({ browser: b.id })), ...keyedProviders.map((id) => ({ provider: id }))];
    const at = provider ? browsers.length + keyedProviders.indexOf(provider.id) : browsers.findIndex((b) => b.id === browser.id);
    const next = targets[(Math.max(at, 0) + (back ? -1 : 1) + targets.length) % targets.length];
    if ("browser" in next) {
      setSavedBrowser(next.browser);
      setSavedProvider("browser");
    } else setSavedProvider(next.provider);
  };

  // --- Ask AI ----------------------------------------------------------------
  const askQuestion = (question: string) => {
    if (!question) return;
    const id = ++aiSeq.current;
    const update = (change: (s: AiState) => AiState) => setAiState((s) => (s && s.id === id ? change(s) : s));
    stopAi.current?.();
    setAiState({ id, question, phase: "reading", answer: "", sources: [] });
    stopAi.current = askMock(
      question,
      (sources) => update((s) => ({ ...s, sources })),
      (text) => update((s) => ({ ...s, phase: "streaming", answer: s.answer + text })),
      () => update((s) => ({ ...s, phase: "done" }))
    );
  };

  /** Enter on a question: asks it, unless its answer is already there or coming. */
  const submitQuestion = () => {
    if (!aiQuery) return;
    if (aiShown) return;
    askQuestion(aiQuery);
  };

  // --- Calculator ------------------------------------------------------------
  /** Enter on a calculation: copies the answer and gets out of the way. */
  const copyAnswer = () => {
    if (calcAnswer === null) return;
    remember(query);
    navigator.clipboard?.writeText(calcAnswer).catch(() => {});
    say(`Copied ${calcAnswer} to the clipboard ${FALLBACK_NOTE}`);
  };

  // --- Clipboard -------------------------------------------------------------
  const clipTitle = (c: ClipItem) =>
    c.kind === "files" ? c.preview.split("\n").map((p) => p.split("\\").pop()).join(", ") : c.preview;
  const pickClip = (clip: ClipItem, copyOnly: boolean) =>
    say(
      copyOnly
        ? `Copied “${clipTitle(clip).slice(0, 40)}” again ${FALLBACK_NOTE}`
        : `Pasted “${clipTitle(clip).slice(0, 40)}” into the app in front ${FALLBACK_NOTE}`
    );
  const runClipAction = (clip: ClipItem, action: ClipAction) => {
    if (action === "keywords") {
      setClipEditing(clip.id);
    } else if (action === "pin") {
      const next = clips.map((c) => (c.id === clip.id ? { ...c, pinned: !c.pinned } : c));
      setClips(next);
      // Pinned clips move to the top: keep the highlight on this one.
      setClipActive(Math.max(0, searchClips(next, query.trim(), 100).findIndex((c) => c.id === clip.id)));
    } else {
      const left = shownClips.length - 1;
      setClips((cs) => cs.filter((c) => c.id !== clip.id));
      setClipActive((i) => (i === null || left === 0 ? null : Math.min(i, left - 1)));
    }
  };
  const submitClipKeywords = (clip: ClipItem, keywords: string) => {
    setClipEditing(null);
    focusSearch(searchRef.current);
    const clean = keywords.split(/\s+/).filter(Boolean).join(" ");
    if (clean === clip.keywords) return;
    setClips((cs) => cs.map((c) => (c.id === clip.id ? { ...c, keywords: clean } : c)));
  };
  const cancelClipKeywords = () => {
    setClipEditing(null);
    focusSearch(searchRef.current);
  };

  // --- Autoplay (hover) ------------------------------------------------------
  const visibleCount = useRef(0);
  visibleCount.current = visible.length;
  const submitRef = useRef<(ctrl: boolean) => void>(() => {});
  const clipCount = useRef(0);
  clipCount.current = shownClips.length;

  /** Plays the hover demo until stopped. Starts only on an empty box in files
   *  mode, so it never replaces something the visitor typed. */
  const startAutoplay = useCallback(() => {
    if (autoplay.current || queryRef.current !== "" || modeRef.current !== "files" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctrl = new AbortController();
    autoplay.current = ctrl;
    const wait = (ms: number) => abortable(ms, ctrl.signal);

    (async () => {
      try {
        for (let n = 0; ; n++) {
          const scene = TOUR[n % TOUR.length];
          await wait(600);
          setMode(scene.mode);
          await wait(450);
          for (let i = 1; i <= scene.text.length; i++) {
            setQuery(scene.text.slice(0, i));
            await wait(AUTOPLAY_TYPE_MS);
          }
          await wait(800);
          if (scene.pick !== undefined) {
            // Steps down to the row, a second on each, then clicks it.
            let at = 0;
            const count = scene.mode === "clipboard" ? clipCount.current : visibleCount.current;
            for (let next = 1; next <= scene.pick && next < count; next++) {
              at = next;
              if (scene.mode === "clipboard") setClipActive(at);
              else setActiveIndex(at);
              await wait(900);
            }
            const attr = scene.mode === "clipboard" ? "" : '[role="option"]';
            rootRef.current?.querySelector<HTMLElement>(`${attr}[data-index="${at}"]`)?.click();
          }
          if (scene.submit) submitRef.current(false);
          await wait(scene.hold);
          setToast(null);
          setQuery("");
          setMode("files");
          setWebState({ kind: "idle" });
          await wait(300);
        }
      } catch {
        // Stopped.
      }
    })();
  }, []);

  /** Stops the hover demo; `reset` also puts the window back as it was. */
  const stopAutoplay = useCallback((reset: boolean) => {
    if (!autoplay.current) return;
    autoplay.current.abort();
    autoplay.current = null;
    if (reset) {
      setQuery("");
      setMode("files");
      setToast(null);
      setWebState({ kind: "idle" });
    }
  }, []);
  useEffect(() => () => autoplay.current?.abort(), []);

  // --- Keyboard --------------------------------------------------------------
  /** The type pills under the bar (All, then each group); `back` goes the
   *  other way. */
  const cycleTypeFilter = (back: boolean) => {
    if (groups.length < 2) return;
    const order: (FileGroup | null)[] = [null, ...groups.map((g) => g.id)];
    const at = order.indexOf(activeFilter);
    setTypeFilter(order[(at + (back ? -1 : 1) + order.length) % order.length]);
    setActiveIndex(0);
  };

  // Tab, while it's held: Q pressed with it steps the type pills instead, so
  // the mode only changes when Tab comes up without a Q.
  const tabHeld = useRef<{ used: boolean } | null>(null);

  const handleKeyUpCapture = (e: ReactKeyboardEvent) => {
    if (e.key !== "Tab" || !tabHeld.current) return;
    const { used } = tabHeld.current;
    tabHeld.current = null;
    if (used || snapMode) return;
    e.preventDefault();
    e.stopPropagation();
    // Along the pills as they're laid out, Clipboard last.
    const order: SearchMode[] = [...SEARCH_MODES, "clipboard"];
    const step = e.shiftKey ? -1 : 1;
    switchMode(order[(order.indexOf(mode) + step + order.length) % order.length]);
  };

  // Results keyboard: runs in the capture phase so the textarea never sees
  // these keys (Enter would add a line).
  const handleKeyDownCapture = (e: ReactKeyboardEvent) => {
    // The browser menu renders in a portal, but its keys bubble through here.
    if ((e.target as HTMLElement).closest('[data-slot="dropdown-menu-content"]')) return;
    // A name being edited in its row takes its own keys, but for moving to
    // another row.
    if ((e.target as HTMLElement).closest("[data-rename]") && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    // So does a clip's keywords box.
    if ((e.target as HTMLElement).closest("[data-keywords]")) return;
    // Alt + W snaps windows, Alt + S searches (the app's two shortcuts).
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key.toLowerCase() === "w" || e.key.toLowerCase() === "s")) {
      e.preventDefault();
      e.stopPropagation();
      toggleSnap(e.key.toLowerCase() === "w");
      return;
    }
    if (snapMode) {
      if (snap.handleKey(e)) {
        e.preventDefault();
        e.stopPropagation();
      } else if (e.key === "Escape") {
        // From the layouts, Escape closes the window: back to searching here.
        e.preventDefault();
        e.stopPropagation();
        toggleSnap(false);
      }
      return;
    }
    // A held Enter repeats; only the first press opens, copies or searches.
    if (e.key === "Enter" && !e.shiftKey && e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // Ctrl+Shift+V opens the clipboard history, and closes it again.
    if (e.key.toLowerCase() === "v" && e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      switchMode(mode === "clipboard" ? "files" : "clipboard");
      return;
    }
    // Tab moves along the mode pills, Shift+Tab back, when it comes up
    // (handleKeyUpCapture). Tab+Q, Q pressed while Tab is held, steps the type
    // pills. Ctrl+Tab is the browser for a web search or URL, and the type
    // pills too.
    if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      // A held Tab repeats; only a new press starts over.
      if (!e.repeat || !tabHeld.current) tabHeld.current = { used: false };
      return;
    }
    if (tabHeld.current && e.key.toLowerCase() === "q" && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      tabHeld.current.used = true;
      if (mode === "files" && results.length) cycleTypeFilter(e.shiftKey);
      return;
    }
    // Backspace in an empty box goes back to searching files.
    if (e.key === "Backspace" && query === "" && mode !== "files") {
      e.preventDefault();
      e.stopPropagation();
      setMode("files");
      return;
    }
    if (clipMode) {
      const current = clipActive === null ? undefined : shownClips[clipActive];
      const key = e.key.toLowerCase();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!shownClips.length) return;
        e.preventDefault();
        e.stopPropagation();
        const step = e.key === "ArrowDown" ? 1 : -1;
        setClipActive((i) => (i === null ? 0 : (i + step + shownClips.length) % shownClips.length));
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        if (current) pickClip(current, false);
      } else if (e.ctrlKey && !e.shiftKey && !e.altKey && key === "c") {
        // Text selected in the box copies as usual; otherwise it's the clip.
        const box = e.target as HTMLTextAreaElement | HTMLInputElement;
        if (box.selectionStart !== box.selectionEnd || !current) return;
        e.preventDefault();
        e.stopPropagation();
        pickClip(current, true);
      } else if (e.ctrlKey && !e.shiftKey && !e.altKey && (key === "p" || key === "k" || key === "d")) {
        e.preventDefault();
        e.stopPropagation();
        if (current) runClipAction(current, key === "p" ? "pin" : key === "k" ? "keywords" : "delete");
      }
      return;
    }
    if (mode === "files" && query === "") {
      // The recent searches listed under the empty box: ArrowDown enters the
      // list, ArrowUp walks back up and out, Enter runs the highlighted one
      // and Escape drops the highlight.
      if (!showRecentFiles || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        setRecentFilesActive((i) => (i === null ? 0 : Math.min(i + 1, recentFiles.length - 1)));
      } else if (recentFilesActive !== null && (e.key === "ArrowUp" || e.key === "Enter" || e.key === "Escape")) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "ArrowUp") setRecentFilesActive(recentFilesActive === 0 ? null : recentFilesActive - 1);
        else if (e.key === "Enter") runRecentFile(recentFiles[recentFilesActive]);
        else setRecentFilesActive(null);
      }
      return;
    }
    if (calcQuery !== null) {
      // No results to move through; Enter copies the answer.
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        copyAnswer();
      }
      return;
    }
    if (urlQuery !== null) {
      // ArrowDown and ArrowUp cycle the browser to open it in; Enter opens it.
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        cycleBrowser(e.key === "ArrowUp");
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        openTypedUrl();
      }
      return;
    }
    if (aiQuery !== null) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        submitQuestion();
      }
      return;
    }
    if (webQuery !== null) {
      if (e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        cycleBrowser(e.shiftKey);
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && showRecentWeb) {
        // Like the empty box's list: ArrowDown enters and walks down, ArrowUp
        // walks back up and out.
        e.preventDefault();
        e.stopPropagation();
        setRecentWebActive((i) =>
          e.key === "ArrowDown" ? (i === null ? 0 : Math.min(i + 1, recentWeb.length - 1)) : i === null || i === 0 ? null : i - 1
        );
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && webResults.length) {
        e.preventDefault();
        e.stopPropagation();
        const step = e.key === "ArrowDown" ? 1 : -1;
        setWebActive((i) => (i === null ? 0 : (i + step + webResults.length) % webResults.length));
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        // With nothing listed to move through, the arrows step through the
        // menu's left column: the browsers, then the providers with a key.
        e.preventDefault();
        e.stopPropagation();
        cycleWebTarget(e.key === "ArrowUp");
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        submit(e.ctrlKey);
      }
      return;
    }
    const current = activeIndex === null ? undefined : visible[activeIndex];
    const plain = !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!rowCount) return;
      e.preventDefault();
      e.stopPropagation();
      const step = e.key === "ArrowDown" ? 1 : -1;
      // Out of the name box too: with one row, the active row doesn't change.
      if (renamingId !== null) leaveRename("row");
      setRowAction(null);
      setActiveIndex((i) => (i === null ? 0 : (i + step + rowCount) % rowCount));
    } else if (e.key === "ArrowRight" && plain && current && current.type !== "app") {
      // Onto the row's buttons, once the caret is at the end of the text:
      // before that, ArrowRight still moves the caret.
      const box = e.target as HTMLTextAreaElement;
      const atEnd =
        !(box instanceof HTMLTextAreaElement) || (box.selectionStart === box.value.length && box.selectionEnd === box.value.length);
      if (rowAction === null && !atEnd) return;
      e.preventDefault();
      e.stopPropagation();
      // Rename opens its box at once; past it, the buttons are only gone onto,
      // and act on Enter.
      const next = rowAction === null ? 0 : Math.min(rowAction + 1, ROW_ACTIONS.length - 1);
      if (ROW_ACTIONS[next] === "rename") startRename(current);
      else setRowAction(next);
    } else if (e.key === "ArrowLeft" && plain && rowAction !== null && current) {
      // Back along the buttons, then off them onto the row.
      e.preventDefault();
      e.stopPropagation();
      const back = rowAction === 0 ? null : rowAction - 1;
      if (back !== null && ROW_ACTIONS[back] === "rename") startRename(current);
      else setRowAction(back);
    } else if (e.key === "Escape" && rowAction !== null) {
      // Off the buttons, rather than clearing the window.
      e.preventDefault();
      e.stopPropagation();
      setRowAction(null);
    } else if (e.key === "Enter" && !e.shiftKey && rowAction !== null && current) {
      e.preventDefault();
      e.stopPropagation();
      runRowAction(current, ROW_ACTIONS[rowAction]);
    } else if (e.key === "Tab") {
      // Ctrl+Tab: the type pills, like Tab+Q; Ctrl+Shift+Tab goes back.
      e.preventDefault();
      e.stopPropagation();
      cycleTypeFilter(e.shiftKey);
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      submit(e.ctrlKey);
    }
  };

  /** Enter: opens the highlighted result, or runs the web search or asks the
   *  AI. `ctrl` is Ctrl+Enter (or Ctrl+click). */
  const submit = (ctrl: boolean) => {
    if (calcQuery !== null) return copyAnswer();
    if (urlQuery !== null) return openTypedUrl();
    if (aiQuery !== null) return submitQuestion();
    if (webQuery !== null) {
      if (!webQuery) {
        if (showRecentWeb && recentWebActive !== null) runRecentWeb(recentWeb[recentWebActive]);
        return;
      }
      remember(webQuery, true);
      // Ctrl+Enter searches in the browser even with a provider.
      if (!provider || ctrl) searchInBrowser(webQuery);
      else if (webResults.length) openWebResult(webResults[webActive ?? 0]);
      else if (webShown?.kind !== "loading") searchProvider(webQuery);
      return;
    }
    if (fallbackActive !== null) return runFallback(FALLBACKS[fallbackActive]);
    const r = visible[activeIndex ?? 0];
    if (r) openResult(r, ctrl);
  };
  submitRef.current = submit;

  /** A fallback row picked: the file search's text, asked of the AI or
   *  searched on the web, in that mode. */
  const runFallback = (f: Fallback) => {
    if (!fallbackText) return;
    if (f === "web") return runRecentWeb(RECENT_WEB_PREFIX + fallbackText);
    setMode("ai");
    focusSearch(searchRef.current);
    askQuestion(fallbackText);
  };

  // --- What's shown ----------------------------------------------------------
  const showResults = results.length > 0;
  const contentShown = contentQuery !== null && resultsFor === query;
  // Inside files with nothing listed: a hint, or why there's nothing.
  const showContentNotice = contentQuery !== null && !showResults && (contentQuery === "" || contentShown);
  const showPanel =
    clipMode ||
    webQuery !== null ||
    aiQuery !== null ||
    urlQuery !== null ||
    showResults ||
    showFallbacks ||
    showContentNotice ||
    showRecentFiles;

  // Which list the arrow keys are moving through, and its highlighted option.
  const listId = useId();
  const [controls, activeOption] =
    webQuery !== null
      ? showRecentWeb
        ? [listId, recentWebActive]
        : [undefined, null]
      : showResults
        ? [listId, activeIndex]
        : showRecentFiles
          ? [listId, recentFilesActive]
          : [undefined, null];
  const activeDescendant = controls && activeOption !== null ? `${listId}-${activeOption}` : undefined;

  // The menu at the end of the web-search and URL rows: the browser to open
  // in and, for a web search, what searches it (an engine in the browser, or
  // a provider whose results show here).
  const menuItemClass = "gap-2 py-1 text-[12px] leading-4 text-white focus:text-white";
  const menuCheck = <CheckIcon size={ROW_ICON_SIZE} className="ml-auto shrink-0" />;
  const menuLabel = (text: string) => (
    <div role="presentation" className="px-2 pt-2 pb-1 text-[10px] leading-3 font-medium text-zinc-500 first:pt-1">
      {text}
    </div>
  );
  const usingProvider = provider !== null;
  const browserItems = browsers.map((b) => (
    <DropdownMenuItem key={b.id} className={menuItemClass} onSelect={() => chooseBrowser(b.id)}>
      <GlobalSearchIcon size={ROW_ICON_SIZE} className="shrink-0" />
      <span className="truncate">{b.name}</span>
      {b.id === browser.id && menuCheck}
    </DropdownMenuItem>
  ));
  const webMenu = (withSources: boolean) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex shrink-0 items-center gap-2 rounded-md px-2 py-1 text-[12px] leading-4 text-white outline-hidden transition-colors hover:bg-white/10 focus-visible:bg-white/10 data-[state=open]:bg-white/10"
        aria-label={withSources ? "Browser and search engine" : "Browser to open in"}
      >
        {/* What searches now: a provider with a key, else the browser it opens in. */}
        {withSources && provider ? (
          <>
            <LogoTile src={provider.logo} />
            <span className="max-w-28 truncate">{provider.name}</span>
          </>
        ) : (
          <>
            <GlobalSearchIcon size={ROW_ICON_SIZE} className="shrink-0" />
            <span className="max-w-28 truncate">{browser.name}</span>
          </>
        )}
        <CaretDownIcon size={ROW_ICON_SIZE} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        avoidCollisions={false}
        className={cn("bs-demo dark border-white/10 bg-zinc-950 text-white", withSources && "w-88")}
        // Portalled out of the scaled demo, so scaled to match, from the
        // corner that sits under the trigger.
        style={{ scale: "var(--demo-scale)", transformOrigin: "top right" }}
        // Hand focus back to the search box, not the trigger.
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          focusSearch(searchRef.current);
        }}
      >
        {withSources ? (
          // Two columns, so the list stays short enough for the screen: where
          // it opens (and the providers that show results here), and what
          // searches it in the browser.
          <div className="grid grid-cols-2 gap-x-1">
            <div className="flex min-w-0 flex-col">
              {menuLabel("Open in")}
              {browserItems}
              {menuLabel("Results here")}
              {PROVIDERS.map((p) => (
                <DropdownMenuItem key={p.id} className={menuItemClass} onSelect={() => chooseWebSource({ provider: p.id })}>
                  <LogoTile src={p.logo} />
                  <span className="truncate">{p.name}</span>
                  {provider?.id === p.id && menuCheck}
                </DropdownMenuItem>
              ))}
            </div>
            <div className="flex min-w-0 flex-col">
              {menuLabel("Search with")}
              {SEARCH_ENGINES.filter((en) => !("ask" in en)).map((en) => (
                <DropdownMenuItem key={en.id} className={menuItemClass} onSelect={() => chooseWebSource({ engine: en.id })}>
                  <LogoTile src={en.logo} />
                  <span className="truncate">{en.name}</span>
                  {!usingProvider && engine === en.id && menuCheck}
                </DropdownMenuItem>
              ))}
              {menuLabel("Ask an assistant")}
              {SEARCH_ENGINES.filter((en) => "ask" in en).map((en) => (
                <DropdownMenuItem key={en.id} className={menuItemClass} onSelect={() => chooseWebSource({ engine: en.id })}>
                  <LogoTile src={en.logo} />
                  <span className="truncate">{en.name}</span>
                  {!usingProvider && engine === en.id && menuCheck}
                </DropdownMenuItem>
              ))}
            </div>
          </div>
        ) : (
          browserItems
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const placeholder = snapMode
    ? "find an open window or an app"
    : mode === "web"
      ? "search the web"
      : mode === "inside"
        ? "find words inside your files"
        : mode === "ai"
          ? `ask ${aiProvider.short} anything`
          : mode === "clipboard"
            ? "search what you copied"
            : "what should i look for you?";

  return (
    // The Escape the app answers by hiding its window clears the box here.
    <div
      ref={rootRef}
      className="bs-demo dark absolute inset-0 overflow-hidden"
      // Hover plays the demo (mouse only: a tap shouldn't start a loop with no
      // way to end it). Using the window for real hands it over.
      onPointerEnter={(e) => e.pointerType === "mouse" && startAutoplay()}
      onPointerLeave={() => stopAutoplay(true)}
      onPointerDownCapture={() => stopAutoplay(false)}
      onKeyDownCapture={() => stopAutoplay(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          setQuery("");
          setMode("files");
        }
      }}
    >
      <div
        className="absolute left-1/2 w-[min(27.5rem,calc(100%-2rem))] -translate-x-1/2"
        style={{ top: BAR_TOP, scale: "var(--demo-scale)", transformOrigin: "50% 0" }}
        onKeyDownCapture={handleKeyDownCapture}
        onKeyUpCapture={handleKeyUpCapture}
      >
        <div className="relative">
          {/* The row above the bar: the preview on the left, the stat pills on
              the right. Both sit on the row's bottom, so the pills stay just
              above the bar whether the preview is there or not. */}
          <div className="absolute inset-x-0 bottom-full mb-2">
            {snapMode ? (
              <SnapHeader snap={snap} />
            ) : (
              <div className="flex items-end justify-between gap-2">
                {showResults && visible.length > 0 && (
                  // Its space is kept for as long as there are results (the square
                  // fades out for ones with nothing to preview).
                  <PreviewPanel
                    result={visible[Math.min(activeIndex ?? 0, visible.length - 1)]}
                    size={PREVIEW_SIZE}
                    thumbSize={PREVIEW_SIZE * 2}
                    // The pills' hairline, not the panel shadow: its drop would
                    // shade the gap below and make it look narrower than theirs.
                    style={{ boxShadow: statPillShadow }}
                  />
                )}
                {/* ml-auto: stays right when there's no preview to its left. */}
                <div className="ml-auto flex items-center gap-1.5 text-[10px] leading-3 font-medium text-zinc-200 tabular-nums">
                  {searchMs !== null && (
                    <span className={cn(statPill, "motion-safe:animate-fade-in")} style={{ boxShadow: statPillShadow }}>
                      <TimeIcon size={11} />
                      {searchMs} ms
                    </span>
                  )}
                  <span className={statPill} style={{ boxShadow: statPillShadow }}>
                    <RamNavIcon size={11} />
                    {memoryMb === null ? (
                      <span className="h-2 w-8 motion-safe:animate-pulse rounded-sm bg-white/15">
                        <span className="sr-only">reading memory use</span>
                      </span>
                    ) : (
                      <>{memoryMb} MB</>
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>
          <SearchBox
            ref={searchRef}
            controls={controls}
            activeDescendant={activeDescendant}
            maxRows={4}
            value={snapMode ? snap.query : query}
            onValueChange={snapMode ? snap.setQuery : setQuery}
            // "2+3=" already ends in "=": just the answer after it.
            ghost={snapMode || calcAnswer === null ? undefined : query.trimEnd().endsWith("=") ? calcAnswer : `= ${calcAnswer}`}
            placeholder={placeholder}
            className="gap-0! bg-black/(--bar-alpha)! p-[5px]! text-white"
            style={{ boxShadow: panelShadow }}
            textareaClassName="placeholder:text-zinc-400!"
            leftSlot={
              snapMode ? (
                <span className="ml-1 flex h-4 items-center rounded-[5px] bg-sky-950 px-1 text-[9px] leading-3 text-sky-200/80 ring-1 ring-sky-500/20">
                  Snap windows
                </span>
              ) : undefined
            }
            rightSlot={
              <button
                type="button"
                aria-label="Settings (not part of the demo)"
                className="group relative isolate inline-flex size-6 cursor-pointer items-center justify-center rounded-lg p-0 outline-none transition-colors duration-80 select-none [&_svg]:size-3.5"
              >
                <span
                  aria-hidden
                  className="absolute inset-px rounded-[inherit] bg-transparent shadow-[0_0_0_1px_transparent] transition-[box-shadow,background-color] [transition-duration:180ms,80ms] [transition-timing-function:cubic-bezier(0.23,1,0.32,1),ease] group-hover:bg-hover group-hover:shadow-[0_0_0_1px_var(--hover)] group-active:bg-active group-active:shadow-[0_0_0_0px_var(--active)] group-active:[transition-duration:80ms,80ms]"
                />
                <span className="relative inline-flex items-center justify-center text-zinc-300">
                  <GearNavIcon size={16} />
                </span>
              </button>
            }
          />
        </div>

        {snapMode && (
          <div className="mt-2 origin-top overflow-hidden rounded-xl bg-black/(--bar-alpha) text-white" style={{ boxShadow: panelShadow }}>
            <WindowList snap={snap} maxHeight={RESULTS_MAX_HEIGHT} />
          </div>
        )}

        {!snapMode && <ModePills mode={mode} onSelect={switchMode} />}

        {!snapMode && showResults && groups.length > 1 && (
          <TypeFilter
            groups={groups}
            total={results.length}
            selected={activeFilter}
            onSelect={(g) => {
              setTypeFilter(g);
              setActiveIndex(0);
            }}
          />
        )}

        {!snapMode && showPanel && (
          // Below the bar. Rises in when it first appears (results, the
          // web-search row, an answer or the recent searches); transform only.
          // mt-[7px]: 8px from the pills' ring, as from the bar.
          <div
            className="mt-[7px] origin-top overflow-hidden rounded-xl bg-black/(--bar-alpha) text-white motion-safe:animate-rise-in"
            style={{ boxShadow: panelShadow }}
          >
            {clipMode ? (
              shownClips.length ? (
                <ClipboardList
                  clips={shownClips}
                  activeIndex={clipActive}
                  onActiveIndexChange={setClipActive}
                  onPick={pickClip}
                  onAction={runClipAction}
                  editingId={clipEditing}
                  onKeywordsSubmit={submitClipKeywords}
                  onKeywordsCancel={cancelClipKeywords}
                  rowError={null}
                  onNearEnd={() => {}}
                  // Less the row of keys under the list.
                  maxHeight={RESULTS_MAX_HEIGHT - 30}
                />
              ) : (
                <p role="status" className="p-3 text-[12px] leading-4 text-zinc-400">
                  {query.trim()
                    ? `Nothing you copied matches “${query.trim()}”.`
                    : "Nothing copied yet. Copy some text or files and it shows up here, kept encrypted on this PC."}
                </p>
              )
            ) : urlQuery !== null ? (
              <div className="flex items-center gap-2 pr-2">
                <button
                  type="button"
                  onClick={openTypedUrl}
                  className="flex min-w-0 flex-1 items-center gap-2 p-3 pr-0 text-left text-[12px] leading-4"
                >
                  <ArrowSquareOutIcon size={ROW_ICON_SIZE} className="shrink-0" />
                  <span className="truncate">Open {webQuery ?? query.trim()}</span>
                </button>
                {webMenu(false)}
              </div>
            ) : aiQuery !== null ? (
              <>
                <div className="flex min-w-0 items-center">
                  <button
                    type="button"
                    onClick={submitQuestion}
                    className={cn(
                      "flex w-full min-w-0 flex-1 items-center gap-2 p-3 text-left text-[12px] leading-4",
                      // An answer follows straight on, 14px under the question as
                      // the panel's other gaps are, not across a divider.
                      aiShown && "pb-2"
                    )}
                  >
                    <LogoTile src={aiProvider.logo} />
                    <span className="truncate">{aiQuery ? `Ask ${aiProvider.short}` : `Type a question to ask ${aiProvider.short}`}</span>
                  </button>
                </div>
                {aiShown && (
                  <StreamedReply
                    key={aiShown.id}
                    answer={aiShown.answer}
                    sources={aiShown.sources}
                    status={aiShown.phase === "done" ? "done" : aiShown.phase === "streaming" ? "streaming" : "reading"}
                    readingLabel={
                      aiShown.sources.length
                        ? `Reading ${aiShown.sources.length} ${aiShown.sources.length === 1 ? "source" : "sources"}…`
                        : "Searching the web…"
                    }
                    // Less the question row and the actions under the answer.
                    maxHeight={RESULTS_MAX_HEIGHT - WEB_ROW_HEIGHT - 36}
                    footnote={aiProvider.model}
                    onRegenerate={() => askQuestion(aiShown.question)}
                    onOpenSource={openWebResult}
                  />
                )}
              </>
            ) : webQuery !== null ? (
              <>
                <div className="flex items-center gap-2 pr-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!webQuery) return;
                      remember(webQuery, true);
                      if (provider) searchProvider(webQuery);
                      else searchInBrowser(webQuery);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 p-3 pr-0 text-left text-[12px] leading-4"
                  >
                    {provider ? (
                      <span className="flex min-w-0 items-center gap-2">
                        <LogoTile src={provider.logo} />
                        <span className="truncate">
                          {webQuery ? `Search on ${provider.name}` : `Type something to search on ${provider.name}`}
                        </span>
                      </span>
                    ) : (
                      <>
                        <LogoTile src={engineOf(engine).logo} />
                        <span className="truncate">{webSearchLabel(engine, webQuery)}</span>
                      </>
                    )}
                  </button>
                  {webMenu(true)}
                </div>
                {showRecentWeb && (
                  <RecentSearches
                    id={listId}
                    label="Recent web searches"
                    searches={recentWeb}
                    display={(s) => s.slice(1)}
                    bordered
                    active={recentWebActive}
                    onActiveChange={setRecentWebActive}
                    onPick={runRecentWeb}
                  />
                )}
                {webShown && (
                  <div className="border-t border-white/[0.06]">
                    {webShown.kind === "loading" ? (
                      <div className="flex flex-col gap-2 p-3" role="status" aria-label={`Searching ${provider?.name}`}>
                        <div className="h-3 w-3/4 motion-safe:animate-pulse rounded-sm bg-white/10" />
                        <div className="h-3 w-1/2 motion-safe:animate-pulse rounded-sm bg-white/10" />
                      </div>
                    ) : webResults.length ? (
                      <WebResults
                        results={webResults}
                        activeIndex={webActive}
                        onActiveIndexChange={setWebActive}
                        onOpen={openWebResult}
                        maxHeight={RESULTS_MAX_HEIGHT - WEB_ROW_HEIGHT}
                      />
                    ) : (
                      <p className="p-3 text-[12px] leading-4 text-zinc-400">No results.</p>
                    )}
                  </div>
                )}
              </>
            ) : showResults || showFallbacks ? (
              <>
                {showResults && (
                  <SearchResults
                    id={listId}
                    results={visible}
                    // On a fallback row, no file row is highlighted.
                    activeIndex={activeIndex !== null && activeIndex < visible.length ? activeIndex : null}
                    onActiveIndexChange={setActiveIndex}
                    // A click is like Enter, Ctrl+click like Ctrl+Enter.
                    onOpen={(r, ctrl) => openResult(r, ctrl)}
                    actionIndex={rowAction}
                    onAction={runRowAction}
                    renamingId={renamingId}
                    onRenameSubmit={submitRename}
                    onRenameCancel={cancelRename}
                    onRenameLeave={leaveRename}
                    rowError={rowError}
                    maxHeight={RESULTS_MAX_HEIGHT}
                  />
                )}
                {showFallbacks && (
                  <FallbackRows
                    text={fallbackText}
                    askLabel={`Ask ${aiProvider.short}`}
                    active={fallbackActive}
                    onActiveChange={(i) => setActiveIndex(i === null ? null : visible.length + i)}
                    onPick={runFallback}
                    bordered={showResults}
                  />
                )}
              </>
            ) : showContentNotice ? (
              <ContentNotice query={contentQuery ?? ""} onChooseFolders={() => say(`Choosing indexed folders opens Windows' indexing options ${FALLBACK_NOTE}`)} />
            ) : (
              <RecentSearches
                id={listId}
                label="Recent searches"
                searches={recentFiles}
                active={recentFilesActive}
                onActiveChange={setRecentFilesActive}
                onPick={runRecentFile}
              />
            )}
          </div>
        )}
      </div>

      {toast && (
        <div className="pointer-events-none absolute inset-x-0 bottom-9 flex justify-center px-4">
          <p
            key={toast.id}
            role="status"
            className="truncate rounded-lg bg-black px-3 py-1.5 text-[12px] leading-4 text-white motion-safe:animate-rise-in"
            style={{ boxShadow: panelShadow }}
          >
            {toast.text}
          </p>
        </div>
      )}
    </div>
  );
}

/** Under a content search with no results: what to type, or why nothing came
 *  back. */
function ContentNotice({ query, onChooseFolders }: { query: string; onChooseFolders: () => void }) {
  return (
    <p role="status" className="p-3 text-[12px] leading-4 text-zinc-400">
      {query === "" ? (
        "Type words to find the files that contain them."
      ) : (
        <>
          No files Windows has indexed contain “{query}”.{" "}
          <button
            type="button"
            onClick={onChooseFolders}
            className="text-zinc-300 underline decoration-white/30 underline-offset-2 hover:text-white"
          >
            Choose indexed folders
          </button>
        </>
      )}
    </p>
  );
}

/** Recent searches in a panel of their own: file searches under the empty
 *  box, web searches under the web-search row while nothing is typed in Web.
 *  Picking one runs it again. */
function RecentSearches({
  id,
  label,
  searches,
  display = (s) => s,
  bordered = false,
  active,
  onActiveChange,
  onPick,
}: {
  /** The listbox's id; each option's id is `${id}-${index}`. */
  id: string;
  label: string;
  /** Newest first. */
  searches: string[];
  /** What a search reads as in the list (web searches drop their "/"). */
  display?: (search: string) => string;
  /** A hairline above, when it sits under another row. */
  bordered?: boolean;
  active: number | null;
  onActiveChange: (index: number | null) => void;
  onPick: (search: string) => void;
}) {
  return (
    <div
      id={id}
      role="listbox"
      aria-label={label}
      onMouseLeave={() => onActiveChange(null)}
      className={cn("flex flex-col p-1.5", bordered && "border-t border-white/[0.06]")}
    >
      {searches.map((s, i) => (
        <div
          key={s}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === active}
          onMouseMove={() => i !== active && onActiveChange(i)}
          onClick={() => onPick(s)}
          className={cn(
            "flex h-7 cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] leading-4 transition-colors duration-80",
            i === active ? "bg-white/10 text-white" : "text-zinc-400"
          )}
        >
          <ClockCounterClockwiseIcon size={ROW_ICON_SIZE} className="shrink-0" />
          <span className="truncate">{display(s)}</span>
        </div>
      ))}
    </div>
  );
}
