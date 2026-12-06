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
