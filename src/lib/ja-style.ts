/**
 * Literal-translation and AI-tell phrasings that the japanese-writing skill flags and that hold
 * for this blog's voice. Only patterns whose fix keeps the meaning go here; the judgement calls
 * (bold count, あなた, 圧倒的, long sentences) are prose in `.claude/rules/blog-writing-style.md`.
 */

export type JaStyleIssue = { rule: string; match: string; message: string };

type Rule = { rule: string; pattern: RegExp; message: string };

const RULES: Rule[] = [
  {
    rule: 'colon-predicate',
    pattern: /(?:です|ます|でした|ました|ません)[:：](?=\s*$)/gmu,
    message: 'end the sentence with 。 instead of a colon after です/ます',
  },
  {
    rule: 'closer',
    pattern: /参考になれば幸いです|いかがでしたか|いかがでしたでしょうか/gu,
    message: 'drop the stock closer; end on the result or the next step',
  },
  {
    rule: 'preamble',
    pattern: /(?:この|本)記事では[^。]*?を(?:解説|紹介)します/gu,
    message: 'drop the "this post explains" preamble; start with the subject',
  },
  {
    rule: 'jyuugen',
    pattern: /約[\d.,]+[^\d\s、。]{0,3}?(?:程度|ほど|くらい|ぐらい|前後)/gu,
    message: '約 and 程度/ほど/くらい/前後 say the same thing; keep one',
  },
  {
    rule: 'niyotte',
    pattern: /することによ(?:って|り)/gu,
    message: 'write 〜して or 〜すると instead of することによって',
  },
];

export const findJaStyleIssues = (text: string): JaStyleIssue[] =>
  RULES.flatMap(({ rule, pattern, message }) =>
    [...text.matchAll(pattern)].map(([match]) => ({ rule, match, message })),
  );
