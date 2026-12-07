import type { APIRoute } from 'astro';
import { latestReleaseApi } from '../../lib/agent-discovery';

// RFC 9727 API catalog. The site has no API of its own; releases (and so the installer download)
// come from GitHub's REST API, so that is the API listed. Content-Type is set by the host config
// (vercel.json, public/_headers): a static build writes only the body.
export const GET: APIRoute = () =>
	new Response(
		JSON.stringify({
			linkset: [
				{
					anchor: latestReleaseApi,
					'service-desc': [
						{
							href: 'https://raw.githubusercontent.com/github/rest-api-description/main/descriptions/api.github.com/api.github.com.json',
							type: 'application/openapi+json',
						},
					],
					'service-doc': [
						{ href: 'https://docs.github.com/en/rest/releases/releases#get-the-latest-release', type: 'text/html' },
					],
					status: [{ href: 'https://www.githubstatus.com/api/v2/status.json', type: 'application/json' }],
				},
			],
		}),
		{ headers: { 'Content-Type': 'application/linkset+json' } },
	);
