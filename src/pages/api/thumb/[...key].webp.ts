import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

import sharp from 'sharp';

import ogImage from '@/components/ogImage';
import { THUMB_HEIGHT, THUMB_WIDTH } from '@/lib/og-image';
import { isVisible } from '@/lib/posts';

// The OG card at list-thumbnail size, for posts without a hero image
// (the full 1200x630 PNG is ~55KB; this is a few KB).
const posts = (await getCollection('blog')).filter(isVisible);

export const GET: APIRoute = async ({ params }) => {
  const post = posts.find((p) => `${p.collection}/${p.id}` === params.key);
  if (!post) return new Response('Not Found', { status: 404 });
  const png = await ogImage(
    post.data.title,
    post.data.lastUpdated ?? post.data.published,
    post.data.category,
  );
  const webp = await sharp(png)
    .resize(THUMB_WIDTH * 2, THUMB_HEIGHT * 2)
    .webp({ quality: 80 })
    .toBuffer();
  return new Response(webp as unknown as BodyInit, {
    headers: { 'Content-Type': 'image/webp' },
  });
};

export const getStaticPaths = () =>
  posts.map((post) => ({ params: { key: `${post.collection}/${post.id}` } }));
