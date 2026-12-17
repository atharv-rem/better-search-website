/** A file or folder in the mock index, or a Start menu app listed with the
 *  files; same shape the app's backend returns. */
export interface SearchResult {
  id: number;
  name: string;
  path: string;
  type: "file" | "directory" | "app";
  size: number;
  modified_at: number;
  open_count: number;
  /** An app's id in the Apps folder. */
  app_id?: string;
}

/** One copy in the mock clipboard history. */
export interface ClipItem {
  id: number;
  /** "files": files copied in Explorer, `preview` their paths one per line. */
  kind: "text" | "files";
  preview: string;
  keywords: string;
  pinned: boolean;
  /** Unix ms. */
  created: number;
  used: number;
  chars: number;
  lines: number;
}
