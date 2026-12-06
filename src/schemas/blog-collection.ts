import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { defineCollection } from 'astro:content';

import { AI_LEVELS } from '@/lib/ai-disclosure';
import { TOPIC_IDS } from '@/lib/topics';

export const blogCollection = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.mdx' }),
  schema: ({ image }) =>
    z.object({
      /** <title> and og:title: up to 32 full-width units (src/lib/heading-rules.ts). */
      title: z.string(),
      /** On-page H1 and post lists: one line, up to 15 full-width units. */
      heading: z.string().optional(),
      description: z.string(),
      /** A file in src/assets (relative path); also the post's og:image. */
      heroImage: image().optional(),
      published: z.date(),
      lastUpdated: z.date().optional(),
      isPublished: z.boolean(),
      category: z
        .enum([
          'programming',
          'design',
          'gadgets',
          'travel',
          'lifestyle',
          'vehicles',
          'other',
        ])
        .default('other'),
      tags: z.array(z.string()).optional(),
      series: z.string().optional(),
      seriesTitle: z.string().optional(),
      seriesOrder: z.number().int().positive().optional(),
      topic: z.enum(TOPIC_IDS),
      /** How much AI took part in writing (src/lib/ai-disclosure.ts). */
      ai: z.enum(AI_LEVELS).optional(),
    }),
});
