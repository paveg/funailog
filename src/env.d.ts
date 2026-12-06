/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

interface ImportMetaEnv {
  // CV Export - Private data (server-side only, no PUBLIC_ prefix)
  readonly CV_ADDRESS?: string;
  readonly CV_PHONE?: string;
  readonly CV_EMAIL?: string;
  readonly CV_BIRTH_DATE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  // Cloudflare Zaraz injects this on the live site; GA4 runs there, not in the page.
  zaraz?: {
    track: (event: string, properties?: Record<string, unknown>) => void;
  };
}
