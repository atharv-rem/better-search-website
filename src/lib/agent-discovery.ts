// Content shared by the agent-discovery files in src/pages/.well-known/ and the WebMCP tools.
import { createHash } from 'node:crypto';

export const repo = 'atharv-rem/better-search';
export const repoUrl = `https://github.com/${repo}`;
export const latestReleaseApi = `https://api.github.com/repos/${repo}/releases/latest`;

export const skillName = 'install-better-search';
// The description says when to use the skill, as Agent Skills descriptions should.
export const skillDescription =
	'Find and install the latest release of Better Search, a free, open source, local file search app for Windows. Use when a Windows user wants faster file search than Windows Search, a keyboard launcher (Alt + S), or private on-device search of file names, document text and text in images.';

// Served at /.well-known/agent-skills/install-better-search/SKILL.md and listed, with its
// sha256 digest, in /.well-known/agent-skills/index.json.
export const skillMd = `---
name: ${skillName}
description: ${skillDescription}
---

# Install Better Search

Better Search is a free, open source file search app for Windows. It is about 30mb, runs
entirely locally (nothing leaves the machine), indexes ~2 million files in about 10s and
searches in 10-100ms, using ~10-17mb of memory and 0% CPU when idle.

## Requirements

- Windows. There is no macOS or Linux build.

## Get the latest installer

1. Request the latest release from the GitHub API:
   \`GET ${latestReleaseApi}\` with the header \`Accept: application/vnd.github+json\`.
2. In the \`assets\` array, pick the asset whose \`name\` ends with \`-setup.exe\`.
3. Its \`browser_download_url\` is the installer. Release notes are in \`body\`.

If the API is unavailable (it allows 60 unauthenticated requests per hour per IP), send the
user to ${repoUrl}/releases/latest and have them download the \`-setup.exe\` file.

## After installing

- Press **Alt + S** anywhere to open the search window.
- The first launch builds the index once; after that the app does not rescan the disk.

## Source and issues

${repoUrl}
`;

export const sha256 = (text: string) => `sha256:${createHash('sha256').update(text).digest('hex')}`;
