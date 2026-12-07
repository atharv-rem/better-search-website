import type { APIRoute } from 'astro';
import { sha256, skillDescription, skillMd, skillName } from '../../../lib/agent-discovery';

// Agent Skills Discovery index (v0.2.0). The digest is taken from the exact text served.
export const GET: APIRoute = () =>
	Response.json({
		$schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
		skills: [
			{
				name: skillName,
				type: 'skill-md',
				description: skillDescription,
				url: `/.well-known/agent-skills/${skillName}/SKILL.md`,
				digest: sha256(skillMd),
			},
		],
	});
