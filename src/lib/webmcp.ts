// WebMCP (https://webmachinelearning.github.io/webmcp/): tools an AI agent driving the browser can
// call on this page. Does nothing in browsers without the API.

type Tool = {
	name: string;
	description: string;
	inputSchema: Record<string, unknown>;
	execute: (input: Record<string, unknown>) => Promise<unknown> | unknown;
};
type ModelContext = { registerTool: (tool: Tool, options?: { signal?: AbortSignal }) => Promise<unknown> | unknown };

const repo = 'atharv-rem/better-search';
const repoUrl = `https://github.com/${repo}`;

const text = (value: unknown) => ({
	content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
});

const tools: Tool[] = [
	{
		name: 'get_app_info',
		description:
			'Describe Better Search: what it is, platform, price, license, performance figures and key features.',
		inputSchema: { type: 'object', properties: {} },
		execute: () =>
			text({
				name: 'Better Search',
				summary: 'Clean, super fast, private and local file search for Windows.',
				platform: 'Windows',
				price: 'Free',
				openSource: true,
				source: repoUrl,
				size: '~30mb',
				performance: {
					indexing: '~2 million file records in ~10s',
					search: '~10-100ms',
					memory: '~10-17mb',
					idleCpu: '0%',
				},
				features: [
					'Indexes once and never touches the disk again',
					'Alt + S opens it instantly',
					'Snap any window, opened or unopened, using the keyboard',
					'Instant web search powered by 4 providers',
					'Built-in calculator',
					'Find any document by what it says',
					'Find any image by what is in it',
				],
			}),
	},
	{
		name: 'get_latest_release',
		description:
			'Get the latest Better Search release: version, publish date, Windows installer download URL and release notes.',
		inputSchema: { type: 'object', properties: {} },
		execute: async () => {
			const fallback = `${repoUrl}/releases/latest`;
			try {
				const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
					headers: { Accept: 'application/vnd.github+json' },
				});
				if (!res.ok) throw new Error(String(res.status));
				const release: {
					tag_name: string;
					published_at: string;
					html_url: string;
					body: string | null;
					assets: { name: string; browser_download_url: string }[];
				} = await res.json();
				const installer = release.assets.find((a) => a.name.endsWith('-setup.exe'));
				return text({
					version: release.tag_name,
					publishedAt: release.published_at,
					installerUrl: installer?.browser_download_url ?? fallback,
					releasePage: release.html_url,
					notes: release.body ?? '',
				});
			} catch {
				return text(`Could not reach the GitHub API. Download the -setup.exe file from ${fallback}`);
			}
		},
	},
	{
		name: 'show_section',
		description: 'Scroll the page to one of its sections.',
		inputSchema: {
			type: 'object',
			properties: {
				section: {
					type: 'string',
					enum: ['demo', 'features', 'comparison', 'changelog'],
					description: 'The section to show.',
				},
			},
			required: ['section'],
		},
		execute: ({ section }) => {
			const el = document.getElementById(String(section));
			if (!el) return text(`No section named "${section}".`);
			el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
			return text(`Showing the ${section} section.`);
		},
	},
];

export function registerWebMcpTools(): AbortController | undefined {
	const mc =
		(document as unknown as { modelContext?: ModelContext }).modelContext ??
		(navigator as unknown as { modelContext?: ModelContext }).modelContext;
	if (!mc?.registerTool) return;
	const controller = new AbortController();
	for (const tool of tools) {
		Promise.resolve(mc.registerTool(tool, { signal: controller.signal })).catch(() => {});
	}
	return controller;
}
