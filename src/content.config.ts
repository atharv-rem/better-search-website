import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Articles under /blog. One markdown file per article; its file name is the URL slug.
const blog = defineCollection({
	loader: glob({ pattern: '*.md', base: './src/content/blog' }),
	schema: z.object({
		title: z.string(),
		// A short label for tight spots like the footer links. Falls back to the title.
		shortTitle: z.string().optional(),
		// Shown in search results, so kept under ~160 characters.
		description: z.string().max(160),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		// The search phrases the article is written for, main one first.
		keywords: z.array(z.string()).min(1),
		// How-to guides, or head-to-head comparisons with another tool. Listed apart on /blog/.
		category: z.enum(['guide', 'comparison']).default('guide'),
	}),
});

export const collections = { blog };
