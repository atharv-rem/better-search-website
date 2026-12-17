---
title: "Better Search vs PowerToys Command Palette (and PowerToys Run)"
shortTitle: "Better Search vs PowerToys"
description: "Better Search vs Microsoft's PowerToys Command Palette and PowerToys Run: file search, launcher features, extensions, previews and which to use."
pubDate: 2026-12-07
category: comparison
keywords:
  - better search vs powertoys
  - powertoys command palette alternative
  - powertoys run alternative
  - command palette file search slow
---

Microsoft's [PowerToys](https://learn.microsoft.com/windows/powertoys/) includes a launcher, **Command Palette**, introduced as the successor to the older **PowerToys Run**. It's free, open source and does a lot from one box. [Better Search](/) overlaps with it as a launcher, but it's built around a different core: its own index of every file on your NTFS drives.

I make Better Search. Command Palette details below come from Microsoft's documentation.

## The short answer

**Choose Command Palette if** you already use PowerToys and want a launcher that runs commands, switches windows, searches WinGet, manages services and accepts community extensions.

**Choose Better Search if** finding files is the main job. Command Palette's file search goes through the Windows Search index, so it only finds what Windows has indexed. Better Search indexes every NTFS drive itself.

## At a glance

| | Command Palette | Better Search |
|---|---|---|
| Price | Free, open source, part of PowerToys | Free, [source on GitHub](https://github.com/atharv-rem/better-search) |
| Opening it | **Win+Alt+Space** | **Alt+S** |
| File search | Type `file` and a space, or open **Search files**; uses the Windows Search index | Default: type any part of a name; its own index of every NTFS drive |
| File coverage | Whatever Windows indexes (user folders by default) | Every NTFS drive |
| Search inside files | Through the Windows Search index | Through the Windows Search index, with `\` |
| Text in images | No | Optional, on-device text recognition |
| Commands | Shell commands, Windows settings, WinGet, services, registry, Terminal profiles, clipboard history, window switching and more | Calculator, web search, AI answers |
| Window management | Switch between open windows | **Alt+W** fills a snap layout from the keyboard |
| Extensions | Extension Gallery for community extensions | None |

## File search: the key difference

Command Palette is a command runner first. File search is one of many things it does: type `file` followed by a space, or pick **Search files**, and it queries the **Windows Search index**. Microsoft's own troubleshooting advice, if file search returns nothing, is to check that Windows Search indexing is working.

That makes its file search inherit Windows Search's limits. By default Windows indexes only your user folders (Documents, Pictures, Desktop and so on), so files on another drive or outside those folders don't show up, and new files appear only once the crawler reaches them. Some users have also [reported slow results](https://github.com/microsoft/PowerToys/issues/52388) when searching for specific file names.

Better Search is a file search first. It reads the Master File Table of every NTFS drive, which lists every file and folder, and indexes a drive with 2 million file records in about 10 seconds. A file watcher applies changes as they happen. Any part of a name matches, results appear 120-170 ms after you stop typing, and the files you open most rise to the top. There's no prefix to type: file search is the default.

If you like Command Palette but want better file search, a community extension, EverythingCommandPalette, routes file search through [Everything](https://www.voidtools.com/) instead.

## Searching inside files

Both reach document contents through the same Windows Search index. In Better Search, start with `\`: `\ contract renewal acme`. The highlighted document is previewed above the search bar, so you can see you've got the right one before opening it.

Better Search can also read the text in your screenshots and photos with Windows' own text recognition, so they turn up in the same search. More in [how to search for text in images](/blog/find-text-in-images-windows/).

## Commands and extensions

Here Command Palette does far more. Out of the box it can:

- run shell commands (`>`)
- open Windows settings (`$`)
- search the web (`??`)
- calculate
- search and install apps with WinGet
- switch between open windows
- browse clipboard history
- manage Windows services, query the registry, open Windows Terminal profiles and Remote Desktop connections
- show system performance and run system commands
- open other PowerToys modules

And its Extension Gallery adds community extensions on top.

Better Search has a smaller set of built-ins, focused on what you'd do right after searching:

- `=` calculator, offline, with exact decimals, units and percentages
- `/` web search in Google, Bing, DuckDuckGo, Brave or a custom engine, in the browser you choose, or ask ChatGPT, Claude, Perplexity or Google AI Mode
- `?` AI answers streamed into the window, with your own key or a local model (Ollama, LM Studio)
- **Alt+W** to [snap windows into a layout from the keyboard](/blog/snap-windows-keyboard/), including launching apps and opening files into each spot

## What about PowerToys Run?

PowerToys Run, opened with **Alt+Space**, is the older PowerToys launcher. It's still available in PowerToys settings, but Command Palette is where Microsoft's launcher work is going. Its file search also uses the Windows Search index, so the comparison above applies to it too.

## Footprint

Command Palette is one module of PowerToys, which you install as a whole and which runs in the background while any of its modules are on.

Better Search is a single app that uses 9-17 MB of memory in the background, with no CPU use while idle.

## Where Command Palette is the better choice

- **Commands:** settings, services, registry, Terminal, WinGet, clipboard history.
- **Extensions** from the gallery.
- **Window switching** by name.
- **You already run PowerToys** for its other tools.

## Where Better Search is the better choice

- **File search across every NTFS drive,** not just indexed folders, as the default action.
- **Ranking** that learns which files you open.
- **Document previews** above the search bar, including PDF and Office pages and Word files without Office.
- **Text in images** found by content search.
- **Filling a whole snap layout** from the keyboard.

## Can you use both?

Yes. They use different shortcuts (**Win+Alt+Space** and **Alt+S**), so many people will want Command Palette for commands and Better Search for files.

## Frequently asked questions

### Why can't Command Palette find my file?

Its file search uses the Windows Search index, which covers your user folders by default. Files in other folders or drives won't show up until you add those locations in **Settings > Privacy & security > Searching Windows**, or use a tool with its own index. See [why Windows Search misses files](/blog/windows-search-slow/).

### Is Command Palette replacing PowerToys Run?

Microsoft introduced Command Palette as the successor to PowerToys Run. Both are available in PowerToys for now.

### Does Better Search work with PowerToys?

Yes. They're separate apps and don't conflict.
