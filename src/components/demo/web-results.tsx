import { useEffect, useRef } from "react";
import { cn } from "./cn";
import { fontWeights } from "./font-weight";
import { useShape } from "./shape";
import { useFluidHover, useRegisterFluidHoverItem } from "./use-fluid-hover";
import { FluidHoverHighlight } from "./fluid-hover-highlight";
import type { WebResult } from "./web-search";

interface WebResultsProps {
  results: WebResult[];
  /** Highlighted row, driven by the keyboard (ArrowUp/Down) or the pointer. */
  activeIndex: number | null;
  onActiveIndexChange: (index: number | null) => void;
  onOpen: (result: WebResult) => void;
  /** CSS pixels; the list scrolls beyond it. */
  maxHeight: number;
}

/** "github.com" for https://www.github.com/a/b. */
export function siteOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const FAVICON_COLORS = ["#4C9BF0", "#F5B73D", "#1ED760", "#FF5C8A", "#A78BFA", "#3DD6C0", "#F97316"];

/** The site's favicon in the app. The demo draws the site's first letter on a
 *  tile instead of fetching one, so it makes no requests of its own. */
export function Favicon({ url, size }: { url: string; size: number }) {
  const site = siteOf(url);
  let h = 0;
  for (const c of site) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-[4px] font-semibold text-black/80 uppercase"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.6), lineHeight: 1, background: FAVICON_COLORS[h % FAVICON_COLORS.length] }}
    >
      {site[0]}
    </span>
  );
}

/** A search provider's results, in the file results' look (search-results.tsx). */
export function WebResults({ results, activeIndex, onActiveIndexChange, onOpen, maxHeight }: WebResultsProps) {
  const shape = useShape();
  const listRef = useRef<HTMLDivElement>(null);
  const hover = useFluidHover(listRef);
  const { handlers, registerItem } = hover;

  // As in SearchResults: only a real mouse move reports the row under the
  // pointer, so new results don't loop with the hook.
  const lastPointerMove = useRef(0);
  useEffect(() => {
    if (hover.activeIndex === null || performance.now() - lastPointerMove.current > 100) return;
    onActiveIndexChange(hover.activeIndex);
  }, [hover.activeIndex, onActiveIndexChange]);

  useEffect(() => {
    if (activeIndex === null) return;
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label="Web results"
      onMouseEnter={handlers.onMouseEnter}
      onMouseMove={(e) => {
        lastPointerMove.current = performance.now();
        handlers.onMouseMove(e);
      }}
      onClick={handlers.onClick}
      className="relative flex flex-col overflow-y-auto p-1.5"
      style={{ maxHeight }}
    >
      <FluidHoverHighlight hover={{ ...hover, activeIndex }} className={cn(shape.bg, "bg-white/10")} />
      {results.map((r, i) => (
        <WebRow
          key={r.url}
          result={r}
          index={i}
          active={i === activeIndex}
          registerItem={registerItem}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}

function WebRow({
  result,
  index,
  active,
  registerItem,
  onOpen,
}: {
  result: WebResult;
  index: number;
  active: boolean;
  registerItem: (index: number, element: HTMLElement | null) => void;
  onOpen: (result: WebResult) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useRegisterFluidHoverItem(registerItem, index, ref);

  return (
    <div
      ref={ref}
      data-index={index}
      role="option"
      aria-selected={active}
      title={result.snippet ? `${result.url}\n\n${result.snippet}` : result.url}
      onClick={() => onOpen(result)}
      className="relative flex h-9 shrink-0 cursor-pointer items-center gap-2 px-2"
    >
      <Favicon url={result.url} size={18} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            "truncate text-[12px] leading-4 transition-colors duration-80",
            active ? "text-white" : "text-zinc-200"
          )}
          style={{ fontVariationSettings: fontWeights.semibold }}
        >
          {result.title}
        </span>
        <span className="truncate text-[10px] leading-3 text-zinc-500">
          <span className="text-zinc-400">{siteOf(result.url)}</span>
          {result.snippet && <> · {result.snippet}</>}
        </span>
      </div>
    </div>
  );
}
