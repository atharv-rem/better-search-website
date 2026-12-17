import type { APIRoute } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';

// Only real, indexable pages belong here. Fragment URLs like /#demo are the same page to a search
// engine, so listing them only adds duplicates. The 404 page is noindex and left out.
export const GET: APIRoute = async ({ site }) => {
	const base = site ? new URL('/', site).href : '/';
	const day = (d: Date) => d.toISOString().slice(0, 10);
	const url = (loc: string, lastmod?: string) =>
		`<url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;

	const posts = (await getCollection('blog')).sort(
		(a: CollectionEntry<'blog'>, b: CollectionEntry<'blog'>) =>
			(b.data.updatedDate ?? b.data.pubDate).valueOf() - (a.data.updatedDate ?? a.data.pubDate).valueOf(),
	);
	// lastmod is when the page's content last changed, not the build date: a lastmod that moves on
	// every deploy teaches crawlers to ignore it. The article list changes when the newest article does.
	const latest = posts.length ? day(posts[0].data.updatedDate ?? posts[0].data.pubDate) : undefined;

	const urls = [
		url(base, latest),
		url(`${base}blog/`, latest),
		...posts.map((p: CollectionEntry<'blog'>) => url(`${base}blog/${p.id}/`, day(p.data.updatedDate ?? p.data.pubDate))),
	].join('');

	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`,
		{ headers: { 'Content-Type': 'application/xml' } },
	);
};
