---
title: "How Better Search Indexes 2 Million Files in 10 Seconds"
shortTitle: "How it indexes 2M files"
description: "Inside a fast Windows file search: reading the NTFS Master File Table, a SQLite FTS5 trigram index, ranking, and a file watcher with no idle CPU use."
pubDate: 2026-12-07
keywords:
  - how fast file search works
  - ntfs master file table search
  - sqlite fts5 trigram file search
  - windows file indexer
---

[Better Search](/) is a file search app for Windows. You press **Alt+S**, type part of a file name, and the file is there before you finish typing. On a release build, a drive with 2 million file records is indexed in about 10 seconds, results show 120-170 ms after you stop typing, and the app sits at 9-17 MB of memory in the background.

None of that comes from a clever trick. It comes from a handful of decisions about what to read, what to store and when to do nothing. This article walks through them.

## The shape of the app

Better Search is a [Tauri](https://tauri.app) app: a Rust shell with a React interface drawn by WebView2. The file index work is done by three small Go programs around one SQLite database:

- **The indexer** reads each drive's file table and writes the index. It runs only when an index is being built, then exits.
- **The search helper** answers searches against the index. The Rust shell talks to it over stdin and stdout, one JSON request and one JSON response per line.
- **The file watcher** keeps the index current as files change.

Splitting them up isn't for show. The indexer needs administrator rights and the others don't, and each one can be as small as its job.

## Step 1: Read the Master File Table instead of walking folders

The obvious way to list every file on a drive is to walk it: open the root folder, list its contents, open each subfolder, repeat. On a drive with hundreds of thousands of folders that's hundreds of thousands of directory reads scattered across the disk, and it's why crawlers take hours.

NTFS has a better source. Every NTFS volume keeps a **Master File Table** (MFT): one fixed-size record per file and folder, holding its name, size, timestamps and the record number of its parent folder. It's one big, mostly contiguous structure, and reading it from start to end is close to a sequential read of the disk.

Better Search's indexer opens the volume and reads the MFT directly. From each in-use record it takes the name, the parent's record number, the size, the modified time and whether it's a folder. That's enough to rebuild every path without ever opening a directory.

Two details matter in practice:

- **It needs administrator rights.** Opening a volume for raw reads is a privileged operation. So the indexer is its own short-lived program, started behind the normal Windows administrator prompt only when an index is built. The app you keep running is never elevated, and the indexer reads names, not file contents.
- **Real MFTs have edge cases.** Files with many hard links or long attribute lists can spread their names across several records (non-resident attribute lists). Handling those properly was one of the early bug fixes.

## Step 2: Skip what nobody searches for

A modern Windows drive is full of files no one will ever search for by name: `WinSxS` component store copies, browser cache blobs, `node_modules` trees with hundreds of thousands of files, `.git` object stores, Python virtualenvs, build output.

Better Search skips them while reading. By default that includes `WinSxS`, `$Recycle.Bin`, `node_modules`, `.git`, browser and Electron caches (`Cache`, `Code Cache`, `GPUCache` and friends), tool caches, build folders like `.next` and `__pycache__`, virtualenvs, and Rust `target` folders (only when there's a `Cargo.toml` next to them, since "target" is too common a name to skip everywhere). A few are skipped by position rather than name, such as package stores under `AppData`.

On a typical drive this throws away most records before they're ever written, which makes the index smaller, faster to build and faster to search. You can add your own exclusions, by full path or by folder name wherever it appears, or leave out whole drives.

## Step 3: Store names compactly in SQLite

The index is a single SQLite database. Each file or folder is one row:

```sql
CREATE TABLE files (
    id          INTEGER PRIMARY KEY,  -- (volume << 32) | MFT record number
    parent_id   INTEGER,
    name        TEXT NOT NULL,
    is_dir      INTEGER NOT NULL DEFAULT 0,
    size        INTEGER NOT NULL DEFAULT 0,
    modified_at INTEGER NOT NULL DEFAULT 0,
    open_count  INTEGER NOT NULL DEFAULT 0,
    last_opened INTEGER
);
```

Two choices keep it small and easy to update:

- **Full paths aren't stored.** A path is rebuilt by walking `parent_id` up to the drive root, and only for the few results being shown. Storing every full path would repeat `C:\Users\you\Documents\` millions of times.
- **The row id is the MFT record number** (with the volume in the high bits). The same file keeps the same id across re-scans, and a change reported by the file system maps straight to a row.

## Step 4: Find any part of a name with a trigram index

People rarely remember the start of a file name. They remember `budget`, and the file is `Q3budgetFINALv2.xlsx`. A normal word index can't find that, and a `LIKE '%budget%'` scan over a million rows is too slow to run on every keystroke.

SQLite's FTS5 full-text engine has a **trigram tokenizer**: it indexes every three-character sequence of each name. `budget` becomes `bud`, `udg`, `dge`, `get`, and any name containing all four in order is a candidate. That turns substring search into an index lookup:

```sql
CREATE VIRTUAL TABLE files_fts USING fts5 (
    name,
    content = 'files',
    content_rowid = 'id',
    tokenize = 'trigram'
);
```

`content = 'files'` makes it an external-content table: the names live once, in `files`, and the full-text index points at them.

Trigrams need at least three characters, so one- and two-character searches use a plain case-insensitive index on `name` for a prefix match instead. Several words narrow the search, so `invoice 2024` finds names that contain both.

## Step 5: Rank in code, not in SQL

Finding matches is half the job. The other half is putting the right one first, so that **Enter** opens what you meant.

The first version ranked with a long `ORDER BY` full of `LIKE` comparisons, and SQLite evaluated a dozen of them for every match before keeping the top few. For a common word that was most of the search time. Now the query only fetches what ranking needs (id, name, open count, last opened), and the ranking runs in Go over a small heap that keeps the best results seen so far.

Results are ordered by kind first:

1. An exact name, or a shortcut whose name (or a word in it) starts with what you typed, so `code` finds the Visual Studio Code shortcut.
2. Apps (`.exe`) whose names start with what you typed.
3. Other shortcuts and folders.
4. Everything else.

Within each group: exact names first, then the files you open most and most recently, then names that start with your search, then names with a word that starts with it, then shorter names. Your own habits shape the results over time: each time you open a result, its count goes up.

## Step 6: Keep the index current without polling

An index is only useful if it's right. There are two ways it can drift: files changing while the app is running, and files changing while it isn't.

**While running**, the watcher asks Windows to report changes on each drive with `ReadDirectoryChangesW` and applies each create, delete and rename to the index as it happens. Between changes it's blocked waiting on Windows, so it uses no CPU at all while idle.

**While closed**, nothing is watching. So on start-up the watcher catches up, cheaply: adding, deleting or renaming a file updates its folder's modified time, so it compares each folder's time on disk with the one in the index and only lists folders that differ. Folders that haven't changed, which is nearly all of them, have their files skipped entirely. This runs on a background-priority thread so it doesn't compete with you.

## Step 7: Give memory back when hidden

A search window is visible for a few seconds at a time and hidden the rest of the day. Better Search is built around that.

When the window hides, the shell tells the search helper to trim. The helper returns its free heap to Windows and empties its working set, so it drops to a few megabytes until the next search. Touching that memory again costs a soft page fault while Windows still has the pages, which isn't noticeable. The result is 9-17 MB in the background, and about 105 MB while you're actively searching with previews.

## What it deliberately doesn't do

Some of the speed comes from work Better Search leaves to others:

- **No second content index.** Searching inside files (start with `\`) asks the Windows Search index your PC already keeps, so there's no duplicate crawler reading your documents. More in [how to search inside files on Windows](/blog/search-inside-files-windows/).
- **No disk access while searching.** A query only reads the index.
- **No network.** Everything above runs on your PC. Nothing is sent anywhere unless you add your own key for web search or AI answers.

## The numbers

Measured on a release build:

| | Result |
|---|---|
| Full index of a drive with 2 million file records | about 10 seconds |
| Alt+S until the window shows | about 30 ms |
| Typing until results show | 120-170 ms, including a deliberate 100 ms pause while you type |
| Memory in the background | 9-17 MB |
| Memory while searching, with previews | about 105 MB |
| CPU while idle | 0% |

The source code is [on GitHub](https://github.com/atharv-rem/better-search), and you can [download Better Search](https://github.com/atharv-rem/better-search/releases/latest) for free.
