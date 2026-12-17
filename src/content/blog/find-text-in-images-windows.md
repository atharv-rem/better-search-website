---
title: "How to Search for Text in Screenshots and Images on Windows"
shortTitle: "Search text in images"
description: "Find a screenshot or photo by the words in it on Windows. What the built-in tools can do, and how to search all your images' text privately on your PC."
pubDate: 2026-12-07
keywords:
  - search text in images windows
  - find screenshot by text
  - ocr search windows 11
  - search screenshots windows
---

Screenshots are the fastest way to save something: an error message, a receipt, a slide, a code snippet, a conversation. They're also the hardest thing to find again. Windows names them `Screenshot 2026-11-03 142233.png`, so a name search is useless, and a normal content search can't read pixels.

What you need is a search that reads the text **in** your images. Windows has the technology built in, known as OCR (optical character recognition), but it doesn't use it to make your images searchable by default. Here's what you can do with the built-in tools, and how to search the text in all your images at once.

## What Windows can do out of the box

### Copy text from one image: Snipping Tool

In Windows 11, open a screenshot in the Snipping Tool and use **Text actions** to select and copy the text in it. Great when you already have the image open. It doesn't help you find which image has the text.

### Copy text from the screen: PowerToys Text Extractor

If you have [PowerToys](https://learn.microsoft.com/windows/powertoys/), press **Win+Shift+T**, drag a box around any part of the screen, and the text in it is copied to your clipboard. Again, one image at a time.

### Search photos by description: Copilot+ PCs

On Copilot+ PCs, Windows Search can find photos by describing them in your own words. It needs the neural processing unit (NPU) those PCs ship with, so it isn't available on most computers.

### Cloud photo services

Google Photos and OneDrive can search the text in photos you upload to them. That works, but it means uploading your screenshots, which often contain exactly the kind of private details (account numbers, messages, work documents) you'd rather keep on your PC.

None of these lets you type a few words and find the screenshot that contains them among thousands of local images. That's the gap.

## Search the text in all your images with Better Search

[Better Search](/) can read the text in your screenshots and photos with Windows' own text recognition, on your PC, and add it to content search. Once it's on, you find an image the same way you find a document by its words.

### Turn it on

1. Turn on **Index text in images** during Better Search's first-run setup, or later in its settings.
2. Pick the folders to read. If you don't pick any, it reads your Desktop, Documents, Pictures and Downloads (OneDrive's copies when OneDrive keeps them).
3. Let it work. It starts reading in the background shortly after the app starts, at low priority, and shows its progress in settings.

Each image is read once. After that, Better Search checks the folders for new and changed images when it starts and every hour.

### Search

Press **Alt+S** and start your search with a backslash, the same prefix used to [search inside documents](/blog/search-inside-files-windows/):

```
\ invoice 4471
```

Images whose text contains every word you typed show up alongside matching documents. Arrow down to one and the preview above the search bar shows the image, so you can confirm it before opening it. Press **Enter** to open it or **Ctrl+Enter** to show it in File Explorer.

### What it reads

- **Formats:** PNG, JPEG, BMP, GIF and TIFF. WebP and HEIC work too when the free WebP and HEIF image extensions from the Microsoft Store are installed, since Windows needs them to decode those formats.
- **Sizes:** images from 4 KB to 40 MB. Smaller files are icons and thumbnails with nothing worth reading.
- **Cloud-only files are skipped.** If OneDrive keeps an image online only, Better Search leaves it alone rather than downloading it.
- **Languages:** the languages in your Windows profile that include text recognition. To add one, install the language in **Settings > Time & language > Language & region**.

## Private by design

Image text recognition is the kind of feature that should never involve a server, and here it doesn't:

- The text is read by Windows' own OCR engine, on your PC.
- It's stored in a separate file, `images.db`, next to Better Search's file index, and nowhere else.
- It's off until you turn it on.
- You can delete everything it stored from settings at any time, which gives all its disk space back without touching the main file index.

Better Search has no account, no analytics and no cloud index. The only time anything leaves your PC is if you add your own key for web search or AI answers.

## Things you can find this way

- **Error messages** you screenshotted to fix later: `\ access denied 0x80070005`
- **Receipts and invoices** photographed on your phone and synced to your PC: `\ receipt hardware store`
- **Slides** from a talk or a meeting: `\ roadmap q3`
- **Notes on a whiteboard:** `\ sprint retro`
- **Chat screenshots:** a name or a phrase you remember from the conversation
- **Code snippets** shared as images: a function name

## Tips

- **Search for unusual words.** OCR is very good on screenshots of clean text, less so on handwriting or angled photos. A distinctive word (a name, a number, an error code) finds the image even when the rest of the text was read imperfectly.
- **Point it at where screenshots land.** Windows saves screenshots to `Pictures\Screenshots` by default, which the default folders cover. If you save them elsewhere, add that folder.
- **Keep it focused.** Reading tens of thousands of camera photos with no text in them takes time and finds nothing. Pick folders where text-heavy images live.

## Frequently asked questions

### Can Windows search for text in images?

Not across your files by default. Windows can copy text from one image (Snipping Tool, PowerToys Text Extractor), and Copilot+ PCs can find photos by description, but standard Windows Search doesn't make image text searchable. Better Search adds that using Windows' own text recognition.

### Does Better Search upload my images?

No. Images are read on your PC with Windows' built-in OCR, and the text is stored in a local file you can delete from settings.

### Does it slow down my PC?

Reading runs in the background at low priority, and each image is read only once. After the first pass, only new and changed images are read.

### Can it find an image by what's in the picture, like "dog on a beach"?

No. It reads text, not objects or scenes. A photo of a sign or a document is searchable by its words; a photo of a dog isn't.
