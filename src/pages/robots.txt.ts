import type { APIRoute } from 'astro';

// Content-Signal (contentsignals.org): search indexing, AI answers that use the page (ai-input)
// and AI training are all allowed; the site exists to be found. Agentmap points agents at the
// ARD manifest.
export const GET: APIRoute = ({ site }) =>
	new Response(
		[
			'User-agent: *',
			'Content-Signal: ai-train=yes, search=yes, ai-input=yes',
			'Allow: /',
			site ? `Sitemap: ${new URL('/sitemap.xml', site)}` : '',
			site ? `Agentmap: ${new URL('/.well-known/ai-catalog.json', site)}` : '',
		]
			.filter(Boolean)
			.join('\n') + '\n',
	);
