import { defineEcConfig, pluginFramesTexts } from 'astro-expressive-code';

pluginFramesTexts.overrideTexts(undefined, {
  copyButtonTooltip: 'コードをコピー',
  copyButtonCopied: 'コピーしました',
});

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
      tooltipSuccessBackground: 'var(--foreground)',
      tooltipSuccessForeground: 'var(--background)',
      frameBoxShadowCssValue: 'none',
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
