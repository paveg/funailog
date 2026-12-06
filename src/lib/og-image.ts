import { getImage } from 'astro:assets';
import type { CollectionEntry } from 'astro:content';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

// The image that stands for a post on social cards, in lists and in JSON-LD:
// its hero image cropped to 1200x630, or else the generated OG card.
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

// The small image beside a post in lists (rendered at up to 160x84 CSS px, so 2x):
// its hero image, or else the OG card at the same size (src/pages/api/thumb).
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
