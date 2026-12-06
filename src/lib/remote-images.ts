// Post images used to come from microCMS and imgix. They now live in
// src/assets and go through astro:assets; these helpers find the old URLs
// and name the local copies (scripts/localize-images.ts, lint:content).

export const REMOTE_IMAGE_HOSTS = [
  'images.microcms-assets.io',
  'funailog.imgix.net',
] as const;

const parse = (url: string): URL | undefined => {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
};

export const isRemoteImage = (url: string): boolean => {
  const parsed = parse(url);
  return (
    parsed !== undefined &&
    (REMOTE_IMAGE_HOSTS as readonly string[]).includes(parsed.hostname)
  );
};

// The original file: query parameters only ask the CDN for a resized or
// re-encoded copy.
export const originalImageUrl = (url: string): string => {
  const parsed = new URL(url);
  parsed.search = '';
  return parsed.toString();
};

const EXTENSIONS: Record<string, string> = {
  jpg: 'jpg',
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  gif: 'gif',
  avif: 'avif',
  svg: 'svg',
};

const CONTENT_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

// The file extension for a downloaded image: from the URL's path, else from
// the response's content type. undefined when neither names an image.
export const imageExtension = (
  url: string,
  contentType?: string,
): string | undefined => {
  const ext = /\.([a-z0-9]+)$/i.exec(new URL(url).pathname)?.[1];
  const fromPath = ext ? EXTENSIONS[ext.toLowerCase()] : undefined;
  if (fromPath) return fromPath;
  const type = contentType?.split(';')[0]?.trim().toLowerCase();
  return type ? CONTENT_TYPES[type] : undefined;
};

// Where the n-th (1-based) image of a post goes, relative to src/assets.
export const localImageName = (
  postId: string,
  index: number,
  extension: string,
): string => `blog/${postId}/${String(index).padStart(2, '0')}.${extension}`;
