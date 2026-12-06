# src/styles/

Tailwind v4, CSS-first. Colours, fonts and tokens are the `:root` / `.dark` tokens in
`theme.css`. A colour that text sits on gets a pair in `src/lib/theme-contrast.test.ts`.
`--border` is only a decorative rule between rows; a control's only edge uses `--input`.

`Layout.astro` loads `theme.css`, `components.css` and `budoux.css` on every page; `prose.css`
loads on article routes only. The `:focus-visible` ring lives in `budoux.css` on purpose: in
`prose.css` it would vanish outside articles (WCAG 2.4.7).

Japanese typography is four separate layers (body `text-wrap: pretty`, headings
`word-break: auto-phrase` + `balance`, links excluded from BudouX and always underlined with
`underline-offset-3`, `text-autospace`). Do not merge them; see
`docs/adr/0001-prose-typography-layered-design.md`. Keep the BudouX `<wbr>` fallback: Safari and
Firefox need it.

Dark mode is the `.dark` class on `<html>` (`localStorage.theme`, else
`prefers-color-scheme`), not Tailwind's media strategy.
