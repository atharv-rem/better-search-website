// Markdown for agents (acceptmarkdown.com): which requests get markdown, and the markdown 404.
// Shared by middleware.ts (Vercel Routing Middleware) and the tests in tests/. Plain JS so Node
// can run the tests without a build step.

/**
 * Parses an Accept header into media ranges with their q-values.
 * @param {string | null | undefined} accept
 * @returns {{ type: string, q: number }[]}
 */
export function parseAccept(accept) {
	if (!accept) return [];
	return accept
		.split(',')
		.map((part) => {
			const [type, ...params] = part.trim().split(';');
			let q = 1;
			for (const param of params) {
				const [key, value] = param.trim().split('=');
				if (key?.trim().toLowerCase() === 'q') {
					const parsed = Number.parseFloat(value);
					q = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0;
				}
			}
			return { type: type.trim().toLowerCase(), q };
		})
		.filter((range) => range.type);
}

/**
 * The q-value the header gives a media type: the most specific matching range wins
 * (type/subtype, then type/*, then *\/*), as in RFC 9110 section 12.5.1.
 * @param {{ type: string, q: number }[]} ranges
 * @param {string} type
 */
function qualityOf(ranges, type) {
	const [major] = type.split('/');
	const exact = ranges.find((r) => r.type === type);
	if (exact) return exact.q;
	const partial = ranges.find((r) => r.type === `${major}/*`);
	if (partial) return partial.q;
	const any = ranges.find((r) => r.type === '*/*');
	return any ? any.q : 0;
}

/**
 * True when the client names text/markdown itself and prefers it at least as much as HTML.
 * A bare *\/* (curl's default) or a browser's Accept still gets HTML.
 * @param {string | null | undefined} accept
 */
export function wantsMarkdown(accept) {
	const ranges = parseAccept(accept);
	const markdown = ranges.find((r) => r.type === 'text/markdown');
	if (!markdown || markdown.q === 0) return false;
	return markdown.q >= qualityOf(ranges, 'text/html');
}

/** Paths whose markdown copy is /home.md. */
export const homePaths = ['/', '/index.html'];

/**
 * Where astro-llms-md writes the markdown copy of a page (/blog/x/ -> /blog/x.md, /blog/ -> /blog.md).
 * Null for the home page (its copy is /home.md) and for paths that name a file (/llms.txt).
 * @param {string} pathname
 */
export function markdownCopyOf(pathname) {
	const path = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
	if (!path || /\.[^/]+$/.test(path)) return null;
	return `${path}.md`;
}

/**
 * Markdown body for a path that does not exist.
 * @param {string} pathname
 * @param {string} origin e.g. https://www.bettersearch.site
 */
export function notFoundMarkdown(pathname, origin) {
	return `# 404: page not found

There is no page at \`${pathname}\` on ${origin}. Better Search is a free, open source, local file search app for Windows.

Try one of these instead:

- [Home page (markdown)](${origin}/home.md): features, performance and the comparison with Windows search
- [llms.txt](${origin}/llms.txt): what this site offers agents and when to use Better Search
- [Articles (markdown)](${origin}/blog.md): guides to finding files on Windows
- [Sitemap](${origin}/sitemap.xml)
- [Install skill](${origin}/.well-known/agent-skills/install-better-search/SKILL.md): how to download the latest Windows installer
`;
}

/** Headers every markdown response carries. */
export function markdownHeaders(body) {
	return {
		'Content-Type': 'text/markdown; charset=utf-8',
		Vary: 'Accept',
		// Rough estimate (~4 characters per token); there is no tokenizer at the edge.
		'x-markdown-tokens': String(Math.ceil(body.length / 4)),
		'Cache-Control': 'public, max-age=0, must-revalidate',
	};
}

/**
 * The whole middleware decision, with fetch passed in so tests can stub it.
 * Returns a Response to send, or undefined to let the static file (HTML) through.
 * @param {Request} request
 * @param {(input: URL | string, init?: RequestInit) => Promise<Response>} fetchImpl
 * @returns {Promise<Response | undefined>}
 */
export async function handleMarkdownRequest(request, fetchImpl) {
	if (!wantsMarkdown(request.headers.get('accept'))) return;
	const url = new URL(request.url);

	if (homePaths.includes(url.pathname)) {
		const md = await fetchImpl(new URL('/home.md', url));
		if (!md.ok) return;
		const body = await md.text();
		return new Response(body, { headers: markdownHeaders(body) });
	}

	// Anything else: ask for the HTML (this middleware lets that through) to learn whether the
	// path exists. A missing page is answered with a markdown 404; a page with a markdown copy
	// (the articles) with that copy. Other files, and pages without a copy, are left alone.
	const probe = await fetchImpl(url, { method: 'HEAD', headers: { accept: 'text/html' }, redirect: 'manual' });
	if (probe.status === 404) {
		const body = notFoundMarkdown(url.pathname, url.origin);
		return new Response(body, { status: 404, headers: markdownHeaders(body) });
	}
	const copy = probe.ok ? markdownCopyOf(url.pathname) : null;
	if (!copy) return;
	const md = await fetchImpl(new URL(copy, url));
	if (!md.ok) return;
	const body = await md.text();
	return new Response(body, { headers: markdownHeaders(body) });
}
