import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	handleMarkdownRequest,
	markdownCopyOf,
	notFoundMarkdown,
	parseAccept,
	wantsMarkdown,
} from '../src/lib/markdown-negotiation.mjs';

describe('wantsMarkdown', () => {
	const cases = [
		['text/markdown', true],
		['text/markdown, text/html', true],
		['text/html, text/markdown', true], // equal q: markdown was named, so it is served
		['text/markdown;q=0.9, text/html;q=0.8', true],
		['text/markdown;q=0.5, */*;q=0.1', true],
		['TEXT/MARKDOWN', true],
		['text/html;q=0.9, text/markdown;q=0.5', false],
		['text/markdown;q=0', false],
		['text/plain, text/markdown;q=0.5, text/*;q=0.9', false],
		['*/*', false], // curl's default
		['text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', false], // a browser
		['', false],
		[null, false],
		[undefined, false],
	];
	for (const [accept, expected] of cases) {
		it(`${JSON.stringify(accept)} -> ${expected}`, () => assert.equal(wantsMarkdown(accept), expected));
	}
});

describe('parseAccept', () => {
	it('reads types and q-values, clamping and defaulting', () => {
		assert.deepEqual(parseAccept('text/markdown; q=0.4, text/html;level=1, */*;q=7, a/b;q=x'), [
			{ type: 'text/markdown', q: 0.4 },
			{ type: 'text/html', q: 1 },
			{ type: '*/*', q: 1 },
			{ type: 'a/b', q: 0 },
		]);
	});
});

describe('markdownCopyOf', () => {
	const cases = [
		['/blog/', '/blog.md'],
		['/blog/some-article/', '/blog/some-article.md'],
		['/blog/some-article', '/blog/some-article.md'],
		['/blog/some-article/index.html', '/blog/some-article.md'],
		['/', null], // the home page's copy is /home.md
		['/llms.txt', null], // a file, not a page
	];
	for (const [path, expected] of cases) {
		it(`${path} -> ${expected}`, () => assert.equal(markdownCopyOf(path), expected));
	}
});

describe('notFoundMarkdown', () => {
	const body = notFoundMarkdown('/missing', 'https://www.bettersearch.site');
	it('explains the error in markdown', () => {
		assert.match(body, /^# 404: page not found\n/);
		assert.ok(body.length >= 20);
		assert.ok(body.includes('`/missing`'));
	});
	it('links to llms.txt, the sitemap and the markdown home page', () => {
		for (const path of ['/llms.txt', '/sitemap.xml', '/home.md']) {
			assert.ok(body.includes(`(https://www.bettersearch.site${path})`), path);
		}
	});
});

describe('handleMarkdownRequest', () => {
	const origin = 'https://www.bettersearch.site';
	const req = (path, accept) => new Request(origin + path, { headers: accept ? { accept } : {} });
	// A stand-in for the deployment: /home.md exists, /llms.txt exists, everything else is a 404.
	const calls = [];
	const fakeFetch = async (input, init = {}) => {
		const url = new URL(input);
		calls.push({ path: url.pathname, init });
		if (url.pathname === '/home.md') return new Response('# Better Search\n\nHome page.');
		if (url.pathname === '/llms.txt') return new Response('# Better Search');
		if (url.pathname === '/blog/an-article/') return new Response('<!DOCTYPE html>');
		if (url.pathname === '/blog/an-article.md') return new Response('# An article');
		return new Response('not found', { status: 404 });
	};

	it('leaves HTML requests alone without fetching anything', async () => {
		calls.length = 0;
		assert.equal(await handleMarkdownRequest(req('/', 'text/html'), fakeFetch), undefined);
		assert.equal(await handleMarkdownRequest(req('/nope', '*/*'), fakeFetch), undefined);
		assert.equal(calls.length, 0);
	});

	for (const path of ['/', '/index.html']) {
		it(`serves /home.md for ${path} with markdown headers`, async () => {
			const res = await handleMarkdownRequest(req(path, 'text/markdown'), fakeFetch);
			assert.equal(res.status, 200);
			assert.equal(res.headers.get('content-type'), 'text/markdown; charset=utf-8');
			assert.equal(res.headers.get('vary'), 'Accept');
			const body = await res.text();
			assert.equal(body, '# Better Search\n\nHome page.');
			assert.equal(res.headers.get('x-markdown-tokens'), String(Math.ceil(body.length / 4)));
		});
	}

	it('answers a missing path with a markdown 404', async () => {
		calls.length = 0;
		const res = await handleMarkdownRequest(req('/__probe-404', 'text/markdown'), fakeFetch);
		assert.equal(res.status, 404);
		assert.equal(res.headers.get('content-type'), 'text/markdown; charset=utf-8');
		assert.equal(res.headers.get('vary'), 'Accept');
		assert.match(await res.text(), /^# 404: page not found/);
		// The existence probe asks for HTML (so the middleware lets it through) and doesn't follow redirects.
		assert.equal(calls[0].init.headers.accept, 'text/html');
		assert.equal(calls[0].init.redirect, 'manual');
	});

	it('lets an existing non-home file through', async () => {
		assert.equal(await handleMarkdownRequest(req('/llms.txt', 'text/markdown'), fakeFetch), undefined);
	});

	it("serves an article's markdown copy", async () => {
		const res = await handleMarkdownRequest(req('/blog/an-article/', 'text/markdown'), fakeFetch);
		assert.equal(res.status, 200);
		assert.equal(res.headers.get('content-type'), 'text/markdown; charset=utf-8');
		assert.equal(res.headers.get('vary'), 'Accept');
		assert.equal(await res.text(), '# An article');
	});

	it('falls back to HTML when /home.md is missing', async () => {
		const broken = async () => new Response('', { status: 404 });
		assert.equal(await handleMarkdownRequest(req('/', 'text/markdown'), broken), undefined);
	});
});
