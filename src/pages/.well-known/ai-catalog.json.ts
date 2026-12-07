import type { APIRoute } from 'astro';
import { skillDescription, skillName } from '../../lib/agent-discovery';

// ARD (Agentic Resource Discovery) manifest. CORS and Content-Type headers come from the host config.
export const GET: APIRoute = ({ site }) => {
	const host = site?.host ?? 'localhost';
	const abs = (path: string) => (site ? new URL(path, site).href : path);
	return Response.json({
		specVersion: '1.0',
		host: { displayName: 'Better Search', identifier: `did:web:${host}` },
		entries: [
			{
				identifier: `urn:air:${host}:skill:${skillName}`,
				displayName: 'Install Better Search',
				description: skillDescription,
				type: 'text/markdown',
				url: abs(`/.well-known/agent-skills/${skillName}/SKILL.md`),
				representativeQueries: [
					'fast file search app for Windows',
					'download Better Search installer',
					'replace Windows search with a faster local search tool',
				],
			},
			{
				identifier: `urn:air:${host}:docs:llms-txt`,
				displayName: 'Better Search site summary for LLMs',
				description: 'Markdown overview of Better Search: features, performance and comparison with Windows search.',
				type: 'text/markdown',
				url: abs('/llms-full.txt'),
				representativeQueries: [
					'how fast is Better Search',
					'Better Search vs Windows search',
					'private local file search for Windows features',
				],
			},
			{
				identifier: `urn:air:${host}:api:releases`,
				displayName: 'Better Search releases API catalog',
				description: 'RFC 9727 catalog pointing at the GitHub Releases API that serves Better Search installers.',
				type: 'application/linkset+json',
				url: abs('/.well-known/api-catalog'),
				representativeQueries: ['latest Better Search version', 'Better Search changelog and release notes'],
			},
		],
	});
};
