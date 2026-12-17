---
title: "Better Search vs Everything: Which Windows File Search Should You Use?"
shortTitle: "Better Search vs Everything"
description: "Better Search vs Everything (voidtools): how each indexes files, speed, memory, content search, previews and features, and which one to pick."
pubDate: 2026-12-07
category: comparison
keywords:
  - better search vs everything
  - everything alternative
  - voidtools everything alternative
  - everything search vs
---

For years, the answer to "what's faster than Windows Search?" has been [Everything](https://www.voidtools.com/) by voidtools. [Better Search](/) is a newer app built on the same core idea, with a different idea of what a search tool should feel like.

I make Better Search, so take this with that in mind. I've tried to be fair, including about where Everything is the better tool, and the figures for Everything below come from voidtools' own FAQ.

## The short answer

**Choose Everything if** you search network shares or non-NTFS drives, want regex and an advanced query language, or like working in a full results window with sortable columns.

**Choose Better Search if** you want a pop-up search bar you summon with a shortcut, results ranked by what you actually open, previews, fast search inside documents, and the lowest memory use in the background.

## At a glance

| | Everything | Better Search |
|---|---|---|
| Price | Free (freeware) | Free |
| Source code | Closed | [On GitHub](https://github.com/atharv-rem/better-search) |
| How it lists files | Reads the NTFS file table; FAT, exFAT and network drives added as folders | Reads the NTFS file table; NTFS drives only |
| Keeping the index current | NTFS change journal | File watcher, plus a check of changed folders at start-up |
| Administrator rights | Everything service, or running as administrator | One prompt when the index is built; only the short-lived indexer is elevated |
| Where the index lives | In memory | In a SQLite database on disk |
| Memory | About 35 MB for 250,000 files, 100 MB for 1 million | 9-17 MB in the background, about 105 MB while searching with previews |
| Search inside files | `content:` reads files at search time; the 1.5 preview adds content indexing | `\` prefix, answered by the Windows Search index; optional text in images |
| Query language | Wildcards, regex, filters, functions, macros | Plain words; **Tab** filters by type |
| Result order | By a column you choose | Ranked: exact names, apps and files you open often come first |
| Interface | Full window with a sortable results list and a preview pane | Search bar that opens with **Alt+S**, preview above it |
| Extras | HTTP and ETP servers, command-line tool, bookmarks | Calculator, web search, AI answers, keyboard window snapping |

## How each one finds files

Both apps skip the slow part of Windows Search. Instead of crawling folders, they read each NTFS drive's **Master File Table**, the record NTFS keeps of every file and folder, and list a whole drive in seconds. Both find any part of a name, not just the start, so `budget` finds `Q3budgetFINAL.xlsx`.

The differences are in what happens next.

**Everything** keeps its database in memory and follows the NTFS change journal (USN journal) to stay current. Windows maintains that journal itself, so Everything picks up changes made while it wasn't running. It can also index FAT, FAT32 and exFAT drives and network shares by adding them as folders, which are scanned the slower, traditional way.

**Better Search** writes names into a SQLite database with a trigram index, an index of every three-letter sequence in each name, so a search is a lookup rather than a scan. A file watcher applies changes as they happen, and at start-up it compares each folder's modified time with the index to pick up changes made while the app was closed. It reads NTFS drives only.

Better Search also skips folders nobody searches by name while it reads: `WinSxS`, `node_modules`, `.git`, browser caches, build output and similar. Everything indexes everything by default and lets you exclude what you want.

## Speed

Both are fast enough that you'll rarely think about speed again after switching from Windows Search.

voidtools says Everything indexes a fresh Windows 11 install of about 250,000 files in about 5 seconds, and 1 million files in about a minute. Better Search indexes a drive with 2 million file records in about 10 seconds. These numbers aren't directly comparable: they come from different machines, and Better Search counts records it reads, many of which it then skips as excluded. Either way, indexing is a one-time wait.

Searching is effectively instant in both. In Better Search, results appear 120-170 ms after you stop typing, and that includes a deliberate 100 ms pause so the list doesn't redraw on every keystroke.

## Memory

This is the clearest difference, and it comes from where each one keeps its index.

Everything holds its database in RAM. voidtools puts it at about 35 MB for a fresh Windows 11 install and about 100 MB for 1 million files.

Better Search keeps its index on disk, and its search helper gives its memory back to Windows whenever the search window is hidden. Measured with an index of about 213,000 files, it uses 9-17 MB in the background and about 105 MB while you're searching with previews.

On a PC with 16 GB of RAM neither number matters much. On an older laptop, or if you watch your background apps closely, it might.

## Searching inside files

**Everything** can search file contents with `content:`, but as voidtools' FAQ puts it, "File content is not indexed, searching content is slow": it opens and reads each candidate file at search time. Narrowing the search with a folder or extension first helps. The Everything 1.5 preview adds optional content indexing.

**Better Search** doesn't read file contents itself. Start a search with `\` and it asks the Windows Search index, which your PC already maintains, for files containing every word: `\ lease renewal`. Results come back quickly, though which files can be found depends on what Windows indexes. Better Search can also read the text in your screenshots and photos with Windows' own text recognition, so they turn up in the same search. See [how to search inside files on Windows](/blog/search-inside-files-windows/) and [how to search text in images](/blog/find-text-in-images-windows/).

## Day-to-day use

**Everything** opens as a full window: a search box above a results list with columns for name, path, size and date. You can sort by any column, filter, bookmark searches and preview files in a side pane. It's closer to a file manager built around search, and it rewards learning its search syntax.

**Better Search** works like a launcher. Press **Alt+S** from anywhere, type, and press **Enter** to open the top result, or **Ctrl+Enter** to show it in File Explorer. Results are ranked rather than sorted: exact names first, then apps, shortcuts and folders, and files you open often rise over time. Your Start menu apps appear alongside files, so it doubles as an app launcher. Previews appear above the search bar: photos, video frames, PDF and Office pages, code, and Word documents even without Office installed.

## Where Everything is the better choice

- **Network shares, NAS and non-NTFS drives.** Better Search reads NTFS drives only.
- **Advanced queries.** Regex, size and date filters, functions and macros. Better Search has plain words and type filters.
- **Working with large result sets.** Sortable columns, filters and exporting result lists.
- **Searching another PC.** Everything's HTTP and ETP servers let you search a machine over the network.
- **Track record.** Everything has been around for many years and is extremely stable.

## Where Better Search is the better choice

- **A launcher, not a window.** One shortcut, type, Enter. Apps, files and folders in one ranked list.
- **Fast search inside documents,** through the Windows Search index, plus text in images.
- **Previews built in,** including Word documents without Office.
- **Low background memory,** because the index lives on disk.
- **No elevated component left running.** Administrator rights are used only by the indexer, only while it builds the index.
- **Extras in the same box:** a calculator (`=`), web search in your choice of engine (`/`), AI answers with your own key or a local model (`?`), and **Alt+W** to [snap windows into a layout from the keyboard](/blog/snap-windows-keyboard/).

## Can you use both?

Yes. They don't conflict, and some people keep Everything for heavy-duty queries and use a launcher for quickly opening things. Just remember each keeps its own index, so you're paying for two.

## Frequently asked questions

### Is Better Search faster than Everything?

For finding files by name, both are effectively instant. The real differences are memory use, how you search, and what else each tool does.

### Does Better Search use Everything?

No. It reads the NTFS file table itself and keeps its own index.

### Does Better Search work with external drives?

Yes, if they're formatted NTFS. exFAT and FAT32 drives, common on USB sticks and SD cards, aren't supported. Everything can index those as folders.

### Is Everything open source?

No. Everything is freeware. Better Search is free, and its source code is on GitHub.

### Which uses less memory?

Better Search in the background: 9-17 MB, against Everything's roughly 35 MB for a fresh Windows 11 install. Everything's memory grows with the number of files, because its index lives in RAM.
