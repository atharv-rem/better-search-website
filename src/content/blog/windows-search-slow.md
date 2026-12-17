---
title: "Why Windows Search Is Slow (and How to Find Files Instantly)"
shortTitle: "Why Windows Search is slow"
description: "Why Windows Search is slow or misses files, the fixes that actually help, and how a file-name index finds any file on your PC in milliseconds."
pubDate: 2026-12-07
keywords:
  - windows search slow
  - windows 11 search not finding files
  - windows search not working
  - fast file search for windows
---

You know the file exists. You named it yourself. You press the Windows key, type part of its name, and get a web result for something else, a spinner, or nothing at all.

Windows Search isn't broken in a way one setting fixes. It's slow because of how it was designed: it does a lot of work you didn't ask for, and it doesn't look everywhere by default. This article explains why, walks through the fixes that actually help, and then shows a different approach that finds any file by name in a fraction of a second.

## Why Windows Search is slow

### It crawls your files instead of reading the file table

Windows Search builds its index with a background crawler. The crawler walks your folders one by one, opens files, and extracts their properties and contents so you can search for the words inside a Word document or the artist of an MP3.

That's useful, but it's heavy. A crawl of a whole drive can take hours, and the crawler runs at low priority so it doesn't slow your PC down, which means the index is often behind. When you search for a file the crawler hasn't reached yet, Windows either falls back to a slow live scan of the folder (in File Explorer) or shows nothing (in the Start menu).

### By default it only looks in a few folders

Out of the box, Windows indexes in **Classic** mode, which covers your libraries and desktop: Documents, Pictures, Music, Desktop and a few others. A file in `D:\Projects`, on a second drive, or anywhere outside your user folders isn't in the index at all. The Start menu won't find it no matter how exactly you type its name.

**Enhanced** mode indexes the whole PC, but the first crawl is long and the index uses more disk and CPU.

### The Start menu waits on the web

Search from the Start menu or taskbar mixes your files with Bing results and suggestions. Those come over the network, so the results list can change under you as they arrive, and a slow connection makes local search feel slow too.

### It matches words, not parts of names

Windows Search breaks names into words and matches mostly from the start of each word. Searching `voice` finds `voice memo.m4a` but not `invoice_2024.pdf`. If you remember the middle of a file name, or the name is one long string like `Q3budgetFINALv2.xlsx`, Windows Search often comes up empty.

## Fixes that actually help

If you want to keep using Windows Search, these are worth doing, roughly in order of effort.

### 1. Restart the search process

Open Task Manager (**Ctrl+Shift+Esc**), find **SearchHost.exe** on the Details tab (SearchUI.exe on Windows 10), and end it. Windows restarts it the next time you search. This clears a stuck search window without changing any settings.

### 2. Index the folders you actually use

Open **Settings > Privacy & security > Searching Windows**. Either switch to **Enhanced** to index the whole PC, or stay on Classic and use **Customize search locations** to add the folders and drives where your files live. Give the crawler time to catch up afterwards; the indexing status on that page shows how many items are left.

### 3. Rebuild the index

If results are missing or out of date, the index may be damaged. On the same settings page, open **Advanced indexing options**, click **Advanced**, then **Rebuild**. Expect search to be incomplete until the rebuild finishes, which can take a long time on a large drive.

### 4. Turn off web results in the Start menu

If you never want Bing results when you search from the Start menu, you can turn them off with a registry value. Open the Registry Editor, go to `HKEY_CURRENT_USER\Software\Policies\Microsoft\Windows\Explorer` (create the `Explorer` key if it doesn't exist), add a DWORD named `DisableSearchBoxSuggestions` with the value `1`, then sign out and back in. Back up the registry before editing it.

### 5. Repair Windows if search won't start at all

If the search box never responds, run `DISM /Online /Cleanup-Image /RestoreHealth` and then `sfc /scannow` in an administrator terminal to repair system files.

## A faster approach: read the file table directly

Every NTFS drive, which is almost every Windows system drive, keeps a **Master File Table** (MFT): one record for every file and folder on the drive, with its name, size, dates and parent folder. Windows maintains it anyway. Reading it directly gives you the full list of names on a drive in seconds, without walking a single folder.

Tools built this way don't crawl. They read the table once, keep a compact index of names, and then only apply changes as files are created, renamed or deleted. A search never touches the disk, so results appear while you type. This is how [Everything](https://www.voidtools.com/) works, and it's how Better Search works.

## How Better Search finds files

[Better Search](/) is a free file search app for Windows built on that idea:

- **Press Alt+S anywhere.** The search window opens in about 30 ms. Type part of a name and press **Enter** to open the file, or **Ctrl+Enter** to show it in File Explorer.
- **Every NTFS drive, every folder.** It reads each drive's file table directly. A drive with 2 million file records is indexed in about 10 seconds.
- **Any part of a name.** Names go into a trigram index, so `voice` finds `invoice_2024.pdf` and `budget` finds `Q3budgetFINALv2.xlsx`. Several words narrow the search: `invoice 2024`.
- **Results while you type.** Results show 120-170 ms after you stop typing, and that includes a deliberate 100 ms pause so the list doesn't flicker on every keystroke.
- **Always current.** A file watcher applies changes as they happen, and changes made while the app was closed are picked up when it starts.
- **Light.** It uses about 9-17 MB of memory in the background and no CPU while idle.
- **Private.** The index stays on your PC. Nothing is sent anywhere unless you add your own key for web search or AI answers.

It doesn't replace everything Windows Search does, and it doesn't try to. To search inside documents, start your search with `\` (for example `\ tax notes`): Better Search asks the Windows Search index you already have for files containing those words, so there's no second content index running on your PC. Read more in [how to search inside files on Windows](/blog/search-inside-files-windows/).

## Windows Search vs a file-name index

| | Windows Search | Better Search |
|---|---|---|
| How it builds the index | Background crawler, reads files | Reads each NTFS drive's file table |
| What it covers by default | Your user folders (Classic mode) | Every NTFS drive |
| Matching names | Mostly from the start of words | Any part of a name |
| Web results mixed in | Yes, from the Start menu | No |
| Searching file contents | Yes | Yes, through the Windows Search index (`\` prefix) |
| Keeping current | Crawler catches up over time | Changes applied as they happen |

## When Windows Search is still the right tool

A name index is the fastest way to open a file you can partly name. Windows Search is still the better choice when you need to search inside email in Outlook, file properties like a photo's camera model or a song's artist, or files on network shares and non-NTFS drives such as exFAT USB sticks, which have no MFT to read.

## Frequently asked questions

### Why is Windows search not finding my files?

Usually because the file is in a folder Windows doesn't index (Classic mode covers only your user folders), the crawler hasn't reached it yet, or you typed the middle of the name and Windows matches from the start of words. Add the folder in **Settings > Privacy & security > Searching Windows**, or use a tool that reads the whole file table.

### Is it safe to turn off Windows Search?

You can disable the Windows Search service, but you lose content search in File Explorer, Outlook search and the Start menu's app search. If you use Better Search, keep it on: Better Search's `\` content search uses the Windows Search index.

### Does rebuilding the index make search faster?

It fixes missing or stale results caused by a damaged index. It doesn't change how the crawler works, so it won't make a healthy index faster.

### Why does Better Search ask for administrator rights?

Reading a drive's file table directly needs them. Better Search asks once through the normal Windows prompt when it builds the index, and only a short-lived indexing program runs with those rights. It reads file and folder names, not what's inside your files.
