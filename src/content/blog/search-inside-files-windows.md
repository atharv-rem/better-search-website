---
title: "How to Search Inside Files on Windows (Find a Document by Its Text)"
shortTitle: "Search inside files"
description: "Find Word, PDF and text files by the words inside them on Windows: File Explorer's content search, fixing indexing, PowerShell, and a faster shortcut."
pubDate: 2026-12-07
keywords:
  - search inside files windows
  - search file contents windows 11
  - find document by text windows
  - windows search text in files
---

You don't remember what you called the file. You remember what it says: a client's name, a line from a contract, a phrase from your notes. Windows can find files by the words inside them, but the feature is buried, and it only works when indexing is set up the right way.

This guide covers four ways to do it, from the built-in options to the fastest.

## How Windows searches file contents

Windows Search keeps an index of what's inside your documents. Its crawler opens each file in an indexed location and extracts the text using a **filter** for that file type: one for Word documents, one for plain text, and so on. When you search for words, Windows looks them up in that index instead of opening every file.

This means two things must be true for a content search to find a file:

1. The folder the file is in is **indexed**.
2. The file's type is set to have its **contents** indexed, not just its name and properties.

If either is missing, content search will quietly miss the file.

## Method 1: Search contents in File Explorer

1. Open File Explorer and go to the folder you want to search, or **This PC** to search everywhere that's indexed.
2. Click the search box in the top-right corner.
3. Type `content:` followed by your words. Put phrases in quotes:

```
content:"quarterly budget"
```

`content:` tells Windows to match only the text inside files, not names. Without it, File Explorer searches names, properties and contents together, which gives noisier results.

If you're searching a folder that isn't indexed, File Explorer only checks names by default. To make it read contents there too, open **Search options** in the toolbar after you search, then turn on **File contents** under **Advanced options**. Expect it to be slow: Windows has to open and read every file in the folder.

## Method 2: Make sure your files are indexed

If content search doesn't find a file you know contains the words, check indexing.

### Index the right folders

Open **Settings > Privacy & security > Searching Windows**.

- **Classic** indexes your libraries and desktop (Documents, Pictures, Music, Desktop and a few more). Use **Customize search locations** to add other folders or drives.
- **Enhanced** indexes the whole PC. The first crawl takes a while.

### Index the contents of your file types

1. On the same page, open **Advanced indexing options**, then click **Advanced**.
2. Go to the **File Types** tab.
3. Find the extension, such as `docx`, `txt` or `pdf`, and select **Index Properties and File Contents**.

Most common document types are set to index contents already, but check the ones you rely on, especially PDF: if `pdf` has no filter or is set to properties only, install the PDF filter from your PDF reader's maker (Adobe offers one) and rebuild the index.

### Rebuild if results are stale

Back in **Advanced Options** on the **Index Settings** tab, click **Rebuild**. Content search is incomplete until the rebuild finishes.

## Method 3: Search contents from Better Search

[Better Search](/) has a shortcut for content search that skips File Explorer entirely. Press **Alt+S** anywhere and start your search with a backslash:

```
\ tax notes
```

Better Search asks the Windows Search index for files containing every word you typed, and lists the best matches first. Because it uses the index Windows already keeps, it doesn't build a second content index or read your files itself, and nothing leaves your PC.

A few things make this faster than File Explorer in day-to-day use:

- **It opens from anywhere.** No need to open File Explorer and pick the right folder first.
- **Previews above the search bar.** Arrow through the results and see the PDF or Office page, text file or Word document before you open it, even without Office installed, so you can tell which of three similar contracts is the one you want.
- **Enter opens, Ctrl+Enter shows the file in Explorer.**
- **Images too.** If you turn on image text recognition, screenshots and photos whose text contains your words show up alongside documents. See [how to search for text in images on Windows](/blog/find-text-in-images-windows/).
- **Your exclusions apply.** Folders you've excluded in Better Search are left out of content results as well.

The `\` prefix can be changed in settings if you'd prefer another symbol. And since it relies on Windows Search, the indexing steps in Method 2 still decide which files can be found.

## Method 4: Search plain-text files with PowerShell

For code, logs and other plain-text files, especially in folders Windows doesn't index, PowerShell can search contents directly without any index:

```powershell
Get-ChildItem -Path C:\Projects -Recurse -Include *.txt,*.md,*.log |
  Select-String -Pattern "connection refused" -List |
  Select-Object Path
```

`-List` stops at the first match in each file, so you get one line per file. Drop it, and the `Select-Object Path` line, to see every matching line with its line number.

This reads every file on each search, so it's slower over big folders, and it only understands plain text. Word documents (`.docx`) and PDFs are compressed formats, so `Select-String` can't see the words inside them. Use Windows Search for those.

## Which method should you use?

| You want to | Use |
|---|---|
| Find a document by its text, quickly, from anywhere | Better Search with `\` |
| Search contents inside one specific indexed folder | File Explorer with `content:` |
| Search a folder Windows doesn't index, occasionally | File Explorer with **File contents** turned on |
| Grep code or logs | PowerShell `Select-String`, or a tool like Agent Ransack |

## Tips for better content searches

- **Use distinctive words.** A client's name or an invoice number narrows results far more than "meeting notes".
- **Combine words.** Both File Explorer and Better Search find files containing all the words you type, in any order.
- **Quote exact phrases** in File Explorer: `content:"net 30 days"`.
- **Give the indexer time.** After adding folders or rebuilding, content search fills in as the crawler works through your files.

## Frequently asked questions

### Can Windows search the text inside PDF files?

Yes, if PDF contents are indexed. Check the File Types tab in Advanced indexing options. If PDFs are set to properties only, or no filter is listed, install a PDF filter and rebuild the index.

### Why doesn't Windows find a word I know is in a file?

The file's folder may not be indexed, its type may be set to index properties only, or the indexer hasn't reached it yet. The steps in Method 2 cover all three.

### Does Better Search upload my documents to search them?

No. Content search goes from Better Search to the Windows Search index on your PC and back. Better Search doesn't read or store your files' contents for it.

### Can I search inside files on a network drive?

Your PC's Windows Search doesn't crawl network shares; it can only search one by content if the server indexes it. For network shares, a tool that reads files directly, such as Agent Ransack or PowerShell, works better.
