import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  type FileChange,
  autoMergeProblems,
  pageOf,
  withoutInternalLinks,
} from './seo-auto-merge';

import type { GrowthEntry } from './seo-growth';

const POST = 'src/content/blog/2024/u4025qw.mdx';
const PAGE = '/blog/2024/u4025qw/';
const LOG = 'src/data/growth-log.json';

const post = (title: string, body: string, extra = 'tags: [a]') =>
  `---\ntitle: ${title}\ndescription: d\n${extra}\n---\n\n${body}`;

const entry = (id: string, page = PAGE, result?: GrowthEntry['result']) => ({
  id,
  page,
  change: 'title: a → b',
  hypothesis: 'h',
  ...(result ? { result } : {}),
});

const log = (before: object[], after: object[]): FileChange => ({
  path: LOG,
  before: JSON.stringify(before),
  after: JSON.stringify(after),
});

const titleChange = (body = 'Body.'): FileChange => ({
  path: POST,
  before: post('Old', body),
  after: post('New', body),
});

describe('autoMergeProblems', () => {
  it('passes a title change with its growth-log entry', () => {
    expect(
      autoMergeProblems([titleChange(), log([], [entry('x')])], 0),
    ).toEqual([]);
  });

  it('passes a verdict that reverts a worse change', () => {
    const judged = entry('x', PAGE, {
      evaluated: '2027-01-10',
      verdict: 'worse',
      ratio: 0.8,
    });
    const revert = {
      path: POST,
      before: post('New', 'B'),
      after: post('Old', 'B'),
    };
    expect(autoMergeProblems([revert, log([entry('x')], [judged])], 1)).toEqual(
      [],
    );
  });

  it('passes internal links added to another post', () => {
    const other: FileChange = {
      path: 'src/content/blog/2023/desk.mdx',
      before: post('Desk', 'See the monitor review.'),
      after: post('Desk', `See the [monitor review](${PAGE}).`),
    };
    expect(autoMergeProblems([other, log([], [entry('x')])], 0)).toEqual([]);
  });

  it.each<[string, FileChange[], number, string]>([
    [
      'body text',
      [
        { path: POST, before: post('A', 'One.'), after: post('A', 'Two.') },
        log([], [entry('x')]),
      ],
      0,
      `${POST}: body changed beyond internal links`,
    ],
    [
      'an external link',
      [
        {
          path: POST,
          before: post('A', 'Shop.'),
          after: post('A', '[Shop](https://example.com/).'),
        },
        log([], [entry('x')]),
      ],
      0,
      `${POST}: body changed beyond internal links`,
    ],
    [
      'other frontmatter',
      [
        {
          path: POST,
          before: post('A', 'B', 'tags: [a]'),
          after: post('A', 'B', 'tags: [b]'),
        },
        log([], [entry('x')]),
      ],
      0,
      `${POST}: frontmatter tags changed`,
    ],
    [
      'a non-post file',
      [{ path: 'src/pages/index.astro', before: 'a', after: 'b' }],
      0,
      'src/pages/index.astro: not a post or SEO data file',
    ],
    [
      'a new post',
      [{ path: POST, before: null, after: post('A', 'B') }],
      0,
      `${POST}: post added or removed`,
    ],
    [
      'no log entry',
      [titleChange()],
      0,
      'posts changed without a growth-log entry',
    ],
    [
      'a log entry for another page',
      [titleChange(), log([], [entry('x', '/blog/2023/other/')])],
      0,
      `${PAGE}: metadata changed without a growth-log entry`,
    ],
    [
      'a second change this week',
      [titleChange(), log([], [entry('x')])],
      1,
      `${LOG}: more than one new change in 7 days`,
    ],
    [
      'a rewritten entry',
      [log([entry('x')], [{ ...entry('x'), change: 'other' }])],
      0,
      `${LOG}: entry x removed or rewritten`,
    ],
    [
      'an added heading allowance',
      [
        {
          path: 'heading-rules.allow.json',
          before: '{"2024/a":["title"]}',
          after: '{"2024/a":["title","h2:x"]}',
        },
      ],
      0,
      'heading-rules.allow.json: allowance added for 2024/a',
    ],
  ])('holds %s for review', (_, changes, recent, problem) => {
    expect(autoMergeProblems(changes, recent)).toContain(problem);
  });

  it('holds title changes on two posts', () => {
    const second: FileChange = {
      path: 'src/content/blog/2023/desk.mdx',
      before: post('A', 'B'),
      after: post('C', 'B'),
    };
    expect(
      autoMergeProblems([titleChange(), second, log([], [entry('x')])], 0),
    ).toContain('title/description changed on 2 posts');
  });

  it('passes removed heading allowances', () => {
    const allow: FileChange = {
      path: 'heading-rules.allow.json',
      before: '{"2024/a":["title","h2:x"]}',
      after: '{"2024/a":["h2:x"]}',
    };
    expect(autoMergeProblems([allow], 0)).toEqual([]);
  });
});

describe('withoutInternalLinks', () => {
  const text = fc.stringMatching(/^[^[\]()!\n]{0,20}$/);
  const slug = fc.stringMatching(/^[a-z0-9-]{1,12}$/);

  it('law: wrapping words in internal links never changes the result', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(text, fc.option(slug)), { maxLength: 6 }),
        (parts) => {
          const plain = parts.map(([t]) => t).join(' ');
          const linked = parts
            .map(([t, s]) => (s === null ? t : `[${t}](/blog/2024/${s}/)`))
            .join(' ');
          expect(withoutInternalLinks(linked)).toBe(
            withoutInternalLinks(plain),
          );
        },
      ),
    );
  });

  it.each([
    // calibration: internal link → label; images and outside links stay
    ['[a](/blog/2024/x/) b', 'a b'],
    ['![a](/blog/2024/x.png)', '![a](/blog/2024/x.png)'],
    [
      '[a](https://www.funailog.com/blog/2024/x/)',
      '[a](https://www.funailog.com/blog/2024/x/)',
    ],
  ])('%s → %s', (input, output) => {
    expect(withoutInternalLinks(input)).toBe(output);
  });
});

describe('pageOf', () => {
  it('maps a post path to its URL', () => {
    expect(pageOf(POST)).toBe(PAGE);
    expect(pageOf('src/content/page/about.mdx')).toBeNull();
  });
});
