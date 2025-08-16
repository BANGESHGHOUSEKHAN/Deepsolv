import * as cheerio from 'cheerio';

export function loadHtml(html) {
  return cheerio.load(html);
}

export function extractJsonLd($) {
  const blocks = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const text = $(el).contents().text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) parsed.forEach(p => blocks.push(p));
      else blocks.push(parsed);
    } catch {}
  });
  return blocks;
}

export function textOrNull(s) {
  if (!s) return null;
  const t = s.replace(/\s+/g, ' ').trim();
  return t || null;
}
