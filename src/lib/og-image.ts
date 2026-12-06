import { getImage } from 'astro:assets';
import type { CollectionEntry } from 'astro:content';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export const postImagePath = async (
  post: CollectionEntry<'blog'>,
): Promise<string> => {
  if (!post.data.heroImage) {
    return `/api/og/article/${post.collection}/${post.id}.png`;
  }
  const image = await getImage({
    src: post.data.heroImage,
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fit: 'cover',
    format: 'jpg',
  });
  return image.src;
};

export const THUMB_WIDTH = 160;
export const THUMB_HEIGHT = 84;

export const postThumbnailPath = async (
  post: CollectionEntry<'blog'>,
): Promise<string> => {
  if (!post.data.heroImage) {
    return `/api/thumb/${post.collection}/${post.id}.webp`;
  }
  const image = await getImage({
    src: post.data.heroImage,
    width: THUMB_WIDTH * 2,
    height: THUMB_HEIGHT * 2,
    fit: 'cover',
    format: 'webp',
  });
  return image.src;
};
