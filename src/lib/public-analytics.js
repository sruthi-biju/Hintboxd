const BEACON_URL = 'https://static.cloudflareinsights.com/beacon.min.js';
const SITE_TOKEN = '051034ec998d4952b726e03c256c382f';
const PUBLIC_PATHS = new Set(['/', '/index.html', '/play.html']);

export function loadPublicAnalytics(privateSessionKey) {
  const { pathname, hash, search } = window.location;
  if (!PUBLIC_PATHS.has(pathname) || hash || search) return;

  if (privateSessionKey) {
    try {
      if (window.sessionStorage.getItem(privateSessionKey)) return;
    } catch {
      // A blocked session store can hide the presence of a private invite.
      return;
    }
  }

  // Cloudflare's collector can validate the referring origin. Limit it to
  // the origin on measured pages and leave the site's default policy elsewhere.
  const referrer = document.createElement('meta');
  referrer.name = 'referrer';
  referrer.content = 'strict-origin';
  document.head.append(referrer);

  const beacon = document.createElement('script');
  beacon.type = 'module';
  beacon.src = BEACON_URL;
  beacon.dataset.cfBeacon = JSON.stringify({ token: SITE_TOKEN, spa: false });
  document.head.append(beacon);
}
