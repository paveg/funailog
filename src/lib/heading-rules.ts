/**
 * Length rules for titles and headings, so that they never wrap on a 390px phone.
 *
 * Width is counted in "full-width units": an East Asian wide or full-width character is 1,
 * anything else is 0.55 (a proportional Latin glyph is about half as wide).
 */

export const HEADING_LIMITS = {
  /** <title> and og:title: up to 2 lines in search results and share cards. */
  title: 32,
  /** On-page H1 and post lists, 22px on a 350px column: one line. */
  heading: 15,
  /** 21px: one line. */
  h2: 16,
  /** 18px: one line. */
  h3: 18,
} as const;

export type HeadingKind = keyof typeof HEADING_LIMITS;

const NARROW = 0.55;

/** Code point ranges that render full width in Japanese text (East Asian Wide/Fullwidth). */
const WIDE_RANGES: readonly (readonly [number, number])[] = [
  [0x1100, 0x115f],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe30, 0xfe4f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x1f300, 0x1f64f],
  [0x1f900, 0x1f9ff],
  [0x20000, 0x3fffd],
];

const isWide = (codePoint: number): boolean =>
  WIDE_RANGES.some(([from, to]) => codePoint >= from && codePoint <= to);

/** Markdown inline syntax that does not render: links keep their text, code keeps its content. */
export const plainText = (markdown: string): string =>
  markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__|\*|_|~~)(.+?)\1/g, '$2')
    .trim();

export const displayWidth = (text: string): number => {
  let width = 0;
  for (const char of plainText(text)) {
    width += isWide(char.codePointAt(0) ?? 0) ? 1 : NARROW;
  }
  return Math.round(width * 100) / 100;
};

export type Heading = { kind: 'h2' | 'h3'; text: string };

/** ATX H2 and H3 headings outside fenced code blocks. */
export const extractHeadings = (body: string): Heading[] => {
  const headings: Heading[] = [];
  let fence: string | null = null;
  for (const line of body.split('\n')) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker !== undefined) {
      if (fence === null) fence = marker;
      else if (marker.startsWith(fence)) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const match = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (match?.[1] && match[2]) {
      headings.push({ kind: match[1] === '##' ? 'h2' : 'h3', text: match[2] });
    }
  }
  return headings;
};

export type HeadingViolation = {
  /** Allow-list key: `title`, `heading`, `heading:missing`, or `h2:<text>` / `h3:<text>`. */
  key: string;
  message: string;
};

export type HeadingInput = {
  title: string;
  heading?: string | undefined;
  body: string;
};

export const findHeadingViolations = ({
  title,
  heading,
  body,
}: HeadingInput): HeadingViolation[] => {
  const violations: HeadingViolation[] = [];
  const over = (kind: HeadingKind, text: string, key: string) => {
    const width = displayWidth(text);
    const limit = HEADING_LIMITS[kind];
    if (width > limit) {
      violations.push({
        key,
        message: `${kind} is ${width} wide (limit ${limit}): "${text}"`,
      });
    }
  };
  over('title', title, 'title');
  if (heading === undefined || heading.trim() === '') {
    violations.push({
      key: 'heading:missing',
      message: `heading is required (one line, up to ${HEADING_LIMITS.heading} wide)`,
    });
  } else {
    over('heading', heading, 'heading');
  }
  for (const { kind, text } of extractHeadings(body)) {
    over(kind, text, `${kind}:${plainText(text)}`);
  }
  return violations;
};
