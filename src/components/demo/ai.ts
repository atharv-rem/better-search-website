import googleLogo from "../../assets/logos/google.svg?url";
import { mockWebSearch, type WebResult } from "./web-search";

// The AI the demo pretends to be signed in to (lib/ai.ts in the app asks a
// provider with the user's own key). Nothing is sent anywhere: the answer is
// scripted, and streams in word by word the way a real one does.

export interface AiProvider {
  id: string;
  name: string;
  /** "Ask Gemini". */
  short: string;
  model: string;
  logo: string;
}

export const AI_PROVIDER: AiProvider = {
  id: "google",
  name: "Google AI Studio",
  short: "Gemini",
  model: "gemini-flash-latest",
  logo: googleLogo,
};

export type AiSource = WebResult;

interface Script {
  /** Words that pick this answer (any of them, lower case). */
  when: string[];
  answer: string;
}

const SCRIPTS: Script[] = [
  {
    when: ["inside", "contents", "content", "text in"],
    answer:
      "Better Search finds words inside your files with Windows Search, so PDFs, Office documents and text files are matched by what they say, not only by their names.[1] Pick the Inside files pill, type the words and press Enter on a result to open it.[2]\n\nIt can also read the text in images with Windows' own OCR once you turn that on in settings, which finds screenshots by what is written on them.",
  },
  {
    when: ["fast", "speed", "quick", "slow"],
    answer:
      "Better Search reads each drive's file list once and keeps it in a small local index, so a search never touches the disk.[1] That is why it answers in 10 to 100 ms and sits at around 14 MB of memory and no idle CPU.[2]\n\nThe index is kept current by watching the file system, so new files show up without another scan.",
  },
  {
    when: ["snap", "window", "layout"],
    answer:
      "Press Alt + W, choose a layout with the arrow keys, then pick a window, app or file for each zone.[1] Enter places it and Ctrl + Enter snaps what you have so far.[2]",
  },
];

const GENERIC =
  "This demo can't reach an AI, so it answers from a short script. In the app your question goes to the model you chose, with your own key, and the answer streams in just like this.[1] If a web search provider is set up it reads a few pages first and cites them here.[2]\n\nTry asking how Better Search can be so fast, or how to search inside files.";

export function scriptedAnswer(question: string) {
  const q = question.toLowerCase();
  return (SCRIPTS.find((s) => s.when.some((w) => q.includes(w))) ?? { answer: GENERIC }).answer;
}

/** Streams `question`'s answer: sources first (the "reading" step), then the
 *  text in bursts of a few characters. Returns what stops it. */
export function askMock(
  question: string,
  onSources: (sources: AiSource[]) => void,
  onText: (chunk: string) => void,
  onDone: () => void
) {
  let stopped = false;
  const timers: ReturnType<typeof setTimeout>[] = [];
  mockWebSearch(question).then((found) => {
    if (stopped) return;
    onSources(found.slice(0, 3));
    const text = scriptedAnswer(question);
    let at = 0;
    const step = () => {
      if (stopped) return;
      if (at >= text.length) return onDone();
      const size = 4 + Math.floor(Math.random() * 10);
      onText(text.slice(at, at + size));
      at += size;
      timers.push(setTimeout(step, 28 + Math.random() * 40));
    };
    timers.push(setTimeout(step, 500));
  });
  return () => {
    stopped = true;
    timers.forEach(clearTimeout);
  };
}
