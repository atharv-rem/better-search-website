import type { APIRoute } from 'astro';

// Section anchors on the single page (the id="" of each <section> in index.astro).
const sections = ['', '#demo', '#features', '#comparison', '#changelog'];

export const GET: APIRoute = ({ site }) => {
	const base = site ? new URL('/', site).href : '/';
	const lastmod = new Date().toISOString().slice(0, 10); // build date
	const urls = sections
		.map((hash) => `<url><loc>${base}${hash}</loc><lastmod>${lastmod}</lastmod></url>`)
		.join('');
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`,
		{ headers: { 'Content-Type': 'application/xml' } },
	);
};
