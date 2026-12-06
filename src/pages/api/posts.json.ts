import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

import { isVisible } from '@/lib/posts';
import { blogToUnified, sortUnifiedPosts } from '@/types/unified-post';

export const GET: APIRoute = async () => {
  // Fetch blog posts
  const blogPosts = (await getCollection('blog'))
    .filter(isVisible)
    .map(blogToUnified);

  // Sort all posts
  const allPosts = sortUnifiedPosts(blogPosts);

  // Remove originalPost field to reduce JSON size
  const serializedPosts = allPosts.map((post) => ({
    type: post.type,
    slug: post.slug,
    title: post.title,
    heading: post.heading,
    description: post.originalPost?.data.description,
    date: post.date.toISOString(),
    lastUpdated: post.lastUpdated?.toISOString(),
    category: post.category,
    tags: post.tags,
    url: post.url,
  }));

  return new Response(JSON.stringify(serializedPosts), {
    headers: {
      'Content-Type': 'application/json',
    },
  });
};
