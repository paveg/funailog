import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

import { emojiThumbnail } from '@/components/ogImage';
import { THUMB_HEIGHT, THUMB_WIDTH } from '@/lib/og-image';
import { isVisible } from '@/lib/posts';
import { TOPICS } from '@/lib/topics';

// List thumbnail for posts without a hero image: its topic's emoji on its
// category tint (a shrunk OG card was an unreadable white slip at 160px).
const posts = (await getCollection('blog')).filter(isVisible);

export const GET: APIRoute = async ({ params }) => {
  const post = posts.find((p) => `${p.collection}/${p.id}` === params.key);
  if (!post) return new Response('Not Found', { status: 404 });
  const webp = await emojiThumbnail(
    TOPICS[post.data.topic].emoji,
    post.data.category,
    THUMB_WIDTH * 2,
    THUMB_HEIGHT * 2,
  );
  return new Response(webp as unknown as BodyInit, {
    headers: { 'Content-Type': 'image/webp' },
  });
};

export const getStaticPaths = () =>
  posts.map((post) => ({ params: { key: `${post.collection}/${post.id}` } }));
