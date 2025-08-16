export function normalizeOrigin(websiteUrl) {
  const u = new URL(websiteUrl);
  u.hash = '';
  u.search = '';
  return new URL(`${u.protocol}//${u.host}`);
}

export function join(origin, path) {
  return new URL(path, origin).toString();
}
