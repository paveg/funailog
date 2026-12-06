import { toString } from 'mdast-util-to-string';
import readingTime from 'reading-time';

export const remarkReadingTime = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function (tree: any, { data }: any) {
    const textOnPage = toString(tree);
    const rt = readingTime(textOnPage);

    // Whole minutes; the page words it (article.minRead in src/i18n/ui.ts).
    data.astro.frontmatter.minRead = Math.max(1, Math.round(rt.minutes));
  };
};
