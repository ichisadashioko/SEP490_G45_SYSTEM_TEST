import { FONTS_ARE_CACHED } from './font-cache';

/**
 * The Chromium that runs the tests (shared by playwright.config.ts and the fixtures). Not set: the Chromium that
 * `npx playwright install chromium` installs.
 */
export const CHROME: string | undefined = process.env.SAWP_CHROME;

/** SAWP_FAST=1 (scripts/run-fast.sh): no trace, and screenshots of failures only. */
export const FAST = process.env.SAWP_FAST === '1';

/** Proxy of the browser, for loading Google Fonts when they are not cached (lib/font-cache.ts). Not set: no proxy. */
export const PROXY = process.env.SAWP_PROXY ?? '';
export const PROXY_BYPASS = process.env.SAWP_PROXY_BYPASS ?? 'localhost;127.0.0.0/8';

if (!FONTS_ARE_CACHED && PROXY === '') {
  console.warn('No cached fonts: run node scripts/cache-fonts.mjs, or the 320 px checks of spec 25 may fail.');
}

export const CHROME_ARGS = [
  // Chromium's sandbox does not start on every Linux computer. The tests open only the local app.
  '--no-sandbox',
  ...(PROXY ? [`--proxy-server=${PROXY}`, `--proxy-bypass-list=${PROXY_BYPASS}`] : []),
  '--disable-update',
  '--disable-component-update',
  '--ignore-certificate-errors',
  // No browser-initiated traffic (telemetry, updates, safe browsing, sync, translate, field trials, ...):
  '--disable-background-networking',
  '--disable-sync',
  '--disable-breakpad',
  '--disable-domain-reliability',
  '--disable-client-side-phishing-detection',
  '--safebrowsing-disable-auto-update',
  '--disable-default-apps',
  '--disable-component-extensions-with-background-pages',
  '--metrics-recording-only',
  '--no-pings',
  '--no-first-run',
  '--no-default-browser-check',
  '--password-store=basic',
  '--use-mock-keychain',
  '--disable-features=Translate,OptimizationHints,MediaRouter,AutofillServerCommunication,CertificateTransparencyComponentUpdater,InterestFeedContentSuggestions,PrivacySandboxSettings4,OptimizationGuideModelDownloading,DialMediaRouteProvider,GlobalMediaControls',
  '--disable-field-trial-config',
  ...((process.env.SAWP_CHROME_ARGS ?? '').match(/(?:[^\s']+|'[^']*')+/g)?.map((a) => a.replace(/'/g, '')) ?? []),
];

/** With a proxy the remote resources are reachable, so they are no longer blocked (SAWP_ALLOW_EXTERNAL=1 forces it too). */
export const ALLOW_EXTERNAL = process.env.SAWP_ALLOW_EXTERNAL === '1' || (!!PROXY && process.env.SAWP_BLOCK_EXTERNAL !== '1');
