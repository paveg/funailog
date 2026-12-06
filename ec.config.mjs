import { defineEcConfig } from 'astro-expressive-code';

export default defineEcConfig({
  themes: ['github-light', 'github-dark'],
  themeCssSelector: (theme) => {
    if (theme.type === 'dark') return '.dark';
    return ':root:not(.dark)';
  },
  emitExternalStylesheet: false,
  styleOverrides: {
    codeFontFamily: 'var(--font-code, ui-monospace, monospace)',
    codeFontSize: '0.875rem',
    borderRadius: '0.5rem',
    frames: {
      tooltipSuccessBackground: 'var(--accent)',
      // Flat frames, like the rest of the page: border only, no drop shadow.
      frameBoxShadowCssValue: 'none',
      // Copy button: a bare icon, no box over the code until hovered.
      inlineButtonBorder: 'transparent',
      inlineButtonBackgroundIdleOpacity: '0',
    },
    copyButton: {
      size: '1.5rem',
      opacity: '0.5',
      hoverOpacity: '1',
    },
  },
});
