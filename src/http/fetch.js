import got from 'got';

export const http = got.extend({
  headers: { 'user-agent': 'Mozilla/5.0 (InsightsBot/1.0)' },
  timeout: { request: 15000 },
  retry: { limit: 2, methods: ['GET'], statusCodes: [408, 429, 500, 502, 503, 504] },
  https: { rejectUnauthorized: true },
  followRedirect: true
});

export async function getText(url) {
  const res = await http.get(url).text();
  return res;
}

export async function getJson(url) {
  const res = await http.get(url).json();
  return res;
}
