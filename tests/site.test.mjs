// End-to-end checks of the built site. Builds once with the production host, then serves dist/
// the way Vercel does: vercel.json headers, dist/404.html for missing paths, and middleware.ts in
// front of everything its matcher covers. Every public endpoint and machine-readable file is
// requested over HTTP.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import middleware, { config as middlewareConfig } from '../middleware.ts';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const host = 'www.bettersearch.site';
const site = `https://${host}`;

const types = {
	'.html': 'text/html; charset=utf-8',
	'.txt': 'text/plain; charset=utf-8',
	'.md': 'text/markdown; charset=utf-8',
	'.json': 'application/json',
	'.xml': 'application/xml',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
	'.ico': 'image/x-icon',
	'.webmanifest': 'application/manifest+json',
};

const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const hostHeaders = (pathname) => {
	const out = {};
	for (const rule of vercel.headers) {
		if (new RegExp(`^${rule.source}$`).test(pathname)) for (const { key, value } of rule.headers) out[key] = value;
	}
	return out;
};
// Vercel matchers are path-to-regexp; these simple ones read the same as a regex.
const matchers = middlewareConfig.matcher.map((m) => new RegExp(`^${m}$`));

function staticResponse(pathname) {
	let file = join(dist, decodeURIComponent(pathname));
	if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
	let status = 200;
	if (!existsSync(file)) {
		file = join(dist, '404.html');
		status = 404;
	}
	const headers = { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', ...hostHeaders(pathname) };
	return new Response(readFileSync(file), { status, headers });
}

let server;
let origin;

before(async () => {
	execFileSync(process.execPath, [join(root, 'node_modules/astro/bin/astro.mjs'), 'build'], {
		cwd: root,
		env: { ...process.env, VERCEL_PROJECT_PRODUCTION_URL: host },
		stdio: 'pipe',
	});
	server = createServer(async (req, res) => {
		const url = new URL(req.url, origin);
		let response;
		if (matchers.some((m) => m.test(url.pathname))) {
			response = await middleware(new Request(url, { method: req.method, headers: req.headers }));
		}
		response ??= staticResponse(url.pathname);
		res.writeHead(response.status, Object.fromEntries(response.headers));
		res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
	});
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	origin = `http://127.0.0.1:${server.address().port}`;
});
after(() => server?.close());

const get = (path, accept) => fetch(origin + path, { headers: accept ? { accept } : {} });
const local = (url) => url.replace(site, origin);
const visibleText = (html) =>
	html
		.replace(/<(script|style|template)[\s\S]*?<\/\1>/g, '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&[a-z#0-9]+;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

describe('markdown content negotiation on the homepage', () => {
	it('Accept: text/markdown gets markdown with Vary: Accept', async () => {
		const res = await get('/', 'text/markdown');
		assert.equal(res.status, 200);
		assert.match(res.headers.get('content-type'), /^text\/markdown/);
		assert.match(res.headers.get('vary'), /\bAccept\b/);
		const body = await res.text();
		assert.match(body, /^---\ntitle: /);
		assert.match(body, /\n# Better Search: clean, super fast/);
		assert.ok(body.includes('## better search vs'));
		assert.ok(!body.includes('<'), 'no HTML in the markdown');
	});

	it('Accept: text/html still gets the HTML page with Vary: Accept', async () => {
		const res = await get('/', 'text/html,application/xhtml+xml,*/*;q=0.8');
		assert.equal(res.status, 200);
		assert.match(res.headers.get('content-type'), /^text\/html/);
		assert.match(res.headers.get('vary'), /\bAccept\b/);
		assert.match(await res.text(), /^<!DOCTYPE html>/i);
	});
});

describe('agent-friendly 404', () => {
	it('markdown 404 for Accept: text/markdown', async () => {
		const res = await get('/__ora-404-probe-test', 'text/markdown');
		assert.equal(res.status, 404);
		assert.match(res.headers.get('content-type'), /^text\/markdown/);
		assert.match(res.headers.get('vary'), /\bAccept\b/);
		const body = await res.text();
		assert.ok(body.length >= 20);
		assert.ok(body.includes(`${origin}/llms.txt`));
	});

	it('HTML 404 page otherwise, kept out of search and linking to llms.txt', async () => {
		const res = await get('/__ora-404-probe-test', 'text/html');
		assert.equal(res.status, 404);
		assert.match(res.headers.get('content-type'), /^text\/html/);
		const html = await res.text();
		assert.match(html, /<h1[^>]*>\s*page not found/);
		assert.ok(html.includes('href="/llms.txt"'));
		assert.ok(html.includes('<meta name="robots" content="noindex, follow">'));
		assert.ok(!html.includes('rel="canonical"'));
	});

	it('existing files are untouched by a markdown Accept header', async () => {
		const res = await get('/robots.txt', 'text/markdown');
		assert.equal(res.status, 200);
		assert.match(res.headers.get('content-type'), /^text\/plain/);
	});
});

describe('homepage content without JavaScript', () => {
	let html;
	before(async () => (html = await (await get('/')).text()));

	it('has one H1 and sequential heading levels', () => {
		const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
		assert.equal(levels.filter((l) => l === 1).length, 1);
		assert.equal(levels[0], 1);
		levels.reduce((prev, level) => (assert.ok(level <= prev + 1, `h${prev} -> h${level}`), level));
	});

	it('serves 500+ characters of text at a 5%+ text-to-HTML ratio', () => {
		const text = visibleText(html);
		assert.ok(text.length >= 500, `${text.length} chars`);
		const ratio = text.length / Buffer.byteLength(html);
		assert.ok(ratio >= 0.05, `ratio ${(ratio * 100).toFixed(2)}%`);
	});

	it('keeps the feature figures as empty placeholders drawn by the client script', () => {
		const placeholders = [...html.matchAll(/<svg class="fg"[^>]*data-fg="(\w+)"[^>]*><\/svg>/g)];
		assert.equal(placeholders.length, 12);
	});
});

describe('articles', () => {
	let pages;
	before(async () => {
		const sitemap = await (await get('/sitemap.xml')).text();
		pages = [...sitemap.matchAll(/<loc>([^<]+\/blog\/[^<]+\/)<\/loc>/g)].map((m) => m[1]);
	});

	it('the sitemap lists the articles and the homepage links to each', async () => {
		assert.ok(pages.length >= 1);
		const home = await (await get('/')).text();
		for (const url of pages) assert.ok(home.includes(`href="${new URL(url).pathname}"`), url);
	});

	it('each article has one H1, sequential headings, a matching canonical and BlogPosting data', async () => {
		for (const url of pages) {
			const res = await fetch(local(url));
			assert.equal(res.status, 200, url);
			const html = await res.text();
			const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
			assert.equal(levels.filter((l) => l === 1).length, 1, url);
			levels.reduce((prev, level) => (assert.ok(level <= prev + 1, `${url}: h${prev} -> h${level}`), level));
			assert.ok(html.includes(`<link rel="canonical" href="${url}">`), url);
			const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
			assert.equal(ld['@type'], 'BlogPosting', url);
			assert.ok(ld.headline && ld.datePublished, url);
			const description = html.match(/<meta name="description" content="([^"]*)">/)[1];
			assert.ok(description.length <= 160, `${url}: description is ${description.length} chars`);
		}
	});

	it('Accept: text/markdown gets the article in markdown', async () => {
		for (const url of pages) {
			const res = await fetch(local(url), { headers: { accept: 'text/markdown' } });
			assert.equal(res.status, 200, url);
			assert.match(res.headers.get('content-type'), /^text\/markdown/);
			const body = await res.text();
			assert.match(body, /\n# \S/, url);
			assert.ok(!body.includes('<!DOCTYPE'), url);
		}
	});

	it('internal links in articles resolve', async () => {
		for (const url of pages) {
			const html = await (await fetch(local(url))).text();
			const links = new Set([...html.matchAll(/href="(\/[^"#]*)"/g)].map((m) => m[1]));
			for (const link of links) assert.equal((await get(link)).status, 200, `${url} -> ${link}`);
		}
	});
});

describe('brand and product terms', () => {
	let html;
	before(async () => (html = await (await get('/')).text()));

	it('JSON-LD and meta keywords name the product, using words that are on the page', () => {
		const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
		const app = ld['@graph'].find((n) => n['@type'] === 'SoftwareApplication');
		assert.equal(app.name, 'Better Search');
		const keywords = app.keywords.split(', ');
		assert.equal(keywords[0], 'file search for Windows');
		assert.equal(html.match(/<meta name="keywords" content="([^"]*)">/)[1], app.keywords);
		const text = visibleText(html).toLowerCase();
		for (const k of keywords) assert.ok(text.includes(k.toLowerCase()), `"${k}" is on the page`);
	});
});

describe('llms.txt', () => {
	let body;
	let res;
	before(async () => {
		res = await get('/llms.txt');
		body = await res.text();
	});

	it('follows the llmstxt.org layout', () => {
		assert.equal(res.status, 200);
		assert.match(res.headers.get('content-type'), /^text\/plain/);
		assert.match(body, /^# Better Search\n\n> \S/);
		assert.equal(body.match(/^# /gm).length, 1);
		// File-list sections: every bullet is "- [name](url)" with optional ": notes".
		for (const section of ['Docs', 'Optional']) {
			const block = body.split(`\n## ${section}\n\n`)[1].split('\n## ')[0].trim();
			for (const line of block.split('\n')) assert.match(line, /^- \[[^\]]+\]\(https?:\/\/[^)]+\)(: .+)?$/);
		}
	});

	it('says when to use Better Search and how an agent should act', () => {
		assert.match(body, /\n## When to use Better Search\n/);
		assert.match(body, /\n## How an agent should use it\n/);
		assert.ok(body.includes('Do not use it for'));
	});

	it('links only to pages that exist', async () => {
		const links = [...body.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((m) => m[1]).filter((u) => u.startsWith(site));
		assert.ok(links.length >= 5);
		for (const link of links) assert.equal((await fetch(local(link))).status, 200, link);
	});
});

describe('other machine-readable files', () => {
	it('home.md and llms-full.txt start with the page H1', async () => {
		for (const path of ['/home.md', '/llms-full.txt']) {
			const res = await get(path);
			assert.equal(res.status, 200);
			assert.match(await res.text(), /\n# Better Search: clean, super fast/);
		}
		assert.match((await get('/home.md')).headers.get('content-type'), /^text\/markdown/);
	});

	it('agent skills index digests match the served SKILL.md', async () => {
		const res = await get('/.well-known/agent-skills/index.json');
		assert.equal(res.headers.get('access-control-allow-origin'), '*');
		const index = await res.json();
		assert.equal(index.skills.length, 1);
		for (const skill of index.skills) {
			const md = await get(skill.url);
			assert.equal(md.status, 200);
			assert.match(md.headers.get('content-type'), /^text\/markdown/);
			const text = await md.text();
			assert.equal(skill.digest, `sha256:${createHash('sha256').update(text).digest('hex')}`);
			const front = text.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
			assert.equal(front[1], skill.name);
			assert.equal(front[2], skill.description);
			assert.match(skill.description, /Use when /);
		}
	});

	it('ai-catalog.json entries resolve', async () => {
		const res = await get('/.well-known/ai-catalog.json');
		assert.match(res.headers.get('content-type'), /^application\/json/);
		const catalog = await res.json();
		assert.ok(catalog.entries.length > 0);
		for (const entry of catalog.entries) assert.equal((await fetch(local(entry.url))).status, 200, entry.url);
	});

	it('api-catalog is RFC 9727 linkset JSON', async () => {
		const res = await get('/.well-known/api-catalog');
		assert.equal(res.headers.get('content-type'), 'application/linkset+json');
		const { linkset } = await res.json();
		assert.ok(Array.isArray(linkset) && linkset[0].anchor);
	});

	it('robots.txt and sitemap.xml point at absolute URLs', async () => {
		const robots = await (await get('/robots.txt')).text();
		assert.ok(robots.includes(`Sitemap: ${site}/sitemap.xml`));
		assert.ok(robots.includes(`Agentmap: ${site}/.well-known/ai-catalog.json`));
		const sitemap = await (await get('/sitemap.xml')).text();
		assert.match(sitemap, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
		assert.ok(sitemap.includes(`<loc>${site}/</loc>`));
	});

	it('every Link header target on the homepage resolves', async () => {
		const link = (await get('/')).headers.get('link');
		const targets = [...link.matchAll(/<([^>]+)>/g)].map((m) => m[1]);
		assert.ok(targets.includes('/llms.txt'));
		for (const target of targets) assert.equal((await get(target)).status, 200, target);
	});
});
