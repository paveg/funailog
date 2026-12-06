import * as icons from 'lucide-static';

import { categoryStyle } from '@/lib/category-style';

/** The category's Lucide icon as an SVG data URI, stroked in its ink colour. */
export const categoryIconSrc = (category: string | undefined): string => {
  const { icon, ink } = categoryStyle(category);
  const svg = icons[icon].replace(/currentColor/g, ink);
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
};
