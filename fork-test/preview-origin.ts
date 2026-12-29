// FORK TEST SERVER ONLY. Cloudflare serves a preview of the app Worker at
// https://<preview>-virtualrow-test.<account>.workers.dev; only the account's
// owner can create such a host, so the whole pattern is safe to allow.
export const isPreviewOrigin = (origin: string, webUrl: string): boolean => {
  const host = webUrl.replace(/^https:\/\//, '');
  const suffix = `-${host}`;
  if (host === webUrl || !origin.startsWith('https://') || !origin.endsWith(suffix)) return false;
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(origin.slice('https://'.length, -suffix.length));
};
