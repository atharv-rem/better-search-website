// Vercel Routing Middleware (runs on Vercel only, before the static files are served).
// Markdown for Agents: a request that asks for text/markdown gets markdown. The homepage answers
// with the copy astro-llms-md writes at build time (/home.md); a path that does not exist answers
// with a markdown 404. Everyone else gets the static files as usual. The logic lives in
// src/lib/markdown-negotiation.mjs, where tests/ cover it.
import { handleMarkdownRequest } from './src/lib/markdown-negotiation.mjs';

// Every path except the fingerprinted build assets. Requests that don't ask for markdown return
// at once, so ordinary traffic only pays for the header check.
export const config = { matcher: ['/((?!_astro/).*)'] };

export default function middleware(request: Request): Promise<Response | undefined> {
	return handleMarkdownRequest(request, fetch);
}
