import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
	const loc = site ? new URL('/', site).href : '/';
	const lastmod = new Date().toISOString().slice(0, 10); // build date
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url></urlset>\n`,
		{ headers: { 'Content-Type': 'application/xml' } },
	);
};
