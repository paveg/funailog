import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

import ogImage from '@/components/ogImage';
import { isVisible } from '@/lib/posts';
import { TOPICS } from '@/lib/topics';

const docs = await getCollection('page');
const posts = (await getCollection('blog')).filter(isVisible);

const articles = [...docs, ...posts];

export const GET: APIRoute = async ({ params }) => {
  let res = new Response('Not Found', { status: 404 });

  const { type, key } = params;
  if (type === 'article') {
    const article = articles.find(
      (post) => `${post.collection}/${post.id}` === key,
    );

    if (article) {
      const isPost = article.collection === 'blog';
      const image = await ogImage(
        article.data.title,
        isPost
          ? (article.data.lastUpdated ?? article.data.published)
          : undefined,
        isPost ? article.data.category : undefined,
        isPost ? TOPICS[article.data.topic].emoji : undefined,
      );
      res = new Response(image as unknown as BodyInit);
    }
  }
  return res;
};

export async function getStaticPaths() {
  const ogEntries = [
    ...articles.map((article) => ({
      params: { type: 'article', key: `${article.collection}/${article.id}` },
    })),
  ];
  return ogEntries;
}
