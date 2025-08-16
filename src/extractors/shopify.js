import { getJson, getText } from '../http/fetch.js';
import { join } from '../utils/url.js';
import { loadHtml, extractJsonLd, textOrNull } from './common.js';

export async function isLikelyShopify(origin) {
  try {
    const url = join(origin, '/products.json?limit=1');
    const json = await getJson(url);
    return Array.isArray(json?.products);
  } catch {
    try {
      const home = await getText(origin.toString());
      return /cdn\.shopify\.com|Shopify|window\.Shopify/.test(home);
    } catch {
      return false;
    }
  }
}

export async function fetchAllProducts(origin) {
  let page = 1;
  const out = [];

  while (true) {
    const url = join(origin, `/products.json?limit=250&page=${page}`);
    try {
      const json = await getJson(url);
      const products = json?.products || [];
      if (!products.length) break;

      for (const p of products) {
        out.push({
          id: p.id,
          title: p.title,
          handle: p.handle,
          vendor: p.vendor,
          product_type: p.product_type,
          variants: (p.variants || []).map(v => ({
            id: v.id,
            title: v.title,
            price: v.price,
            sku: v.sku,
            available: v.available
          })),
          images: (p.images || []).map(i => i.src),
          url: join(origin, `/products/${p.handle}`)
        });
      }
      if (products.length < 250) break;
      page++;
    } catch {
      break;
    }
  }
  return out;
}

export async function fetchHomePageInsights(origin) {
  const html = await getText(origin.toString());
  const $ = loadHtml(html);
  const ld = extractJsonLd($);

  // Hero products via JSON-LD (ItemList/Product)
  const heroSet = new Map();
  for (const block of ld) {
    if (block['@type'] === 'ItemList' && Array.isArray(block.itemListElement)) {
      for (const el of block.itemListElement) {
        const url = el?.item?.url || el?.url;
        const name = el?.item?.name || el?.name;
        if (url && name) heroSet.set(url, { title: name, url });
      }
    }
    if (block['@type'] === 'Product' && block.name && block.url) {
      heroSet.set(block.url, { title: block.name, url: block.url });
    }
  }

  // Heuristic: featured product anchors on homepage
  $('a[href*="/products/"]').slice(0, 20).each((_, a) => {
    const href = $(a).attr('href');
    const title = $(a).attr('title') || $(a).text();
    if (href) {
      const abs = new URL(href, origin).toString();
      heroSet.set(abs, { title: textOrNull(title) || abs, url: abs });
    }
  });

  // Socials from footer/header anchors
  const socials = {
    instagram: null, facebook: null, tiktok: null, youtube: null, twitter: null, pinterest: null
  };
  $('a[href]').each((_, a) => {
    const href = ($(a).attr('href') || '').toLowerCase();
    if (href.includes('instagram.com') && !socials.instagram) socials.instagram = href;
    if (href.includes('facebook.com') && !socials.facebook) socials.facebook = href;
    if (href.includes('tiktok.com') && !socials.tiktok) socials.tiktok = href;
    if (href.includes('youtube.com') && !socials.youtube) socials.youtube = href;
    if ((href.includes('twitter.com') || href.includes('x.com')) && !socials.twitter) socials.twitter = href;
    if (href.includes('pinterest.com') && !socials.pinterest) socials.pinterest = href;
  });

  // Contacts
  const emails = new Set();
  const phones = new Set();
  $('a[href^="mailto:"]').each((_, a) => emails.add(($(a).attr('href') || '').replace(/^mailto:/, '').split('?')[0]));
  $('a[href^="tel:"]').each((_, a) => phones.add(($(a).attr('href') || '').replace(/^tel:/, '')));
  let contactPage = null;
  const contactAnchor = $('a[href*="/contact"], a[href*="/pages/contact"]').first();
  if (contactAnchor.length) contactPage = new URL(contactAnchor.attr('href'), origin).toString();

  // About
  let aboutUrl = null, aboutText = null;
  const aboutAnchor = $('a[href*="/about"], a[href*="/pages/about"]').first();
  if (aboutAnchor.length) {
    aboutUrl = new URL(aboutAnchor.attr('href'), origin).toString();
    try {
      const aboutHtml = await getText(aboutUrl);
      const $$ = loadHtml(aboutHtml);
      const t = $$('.rte, main, article').text().replace(/\s+/g, ' ').trim();
      if (t) aboutText = t.slice(0, 2000);
    } catch {}
  }

  // Important links
  let tracking = null, blogs = null;
  $('a[href]').each((_, a) => {
    const href = $(a).attr('href') || '';
    const abs = new URL(href, origin).toString();
    if (!tracking && /track|order-tracking/i.test(href)) tracking = abs;
    if (!blogs && (/\/blogs\//i.test(href) || /\/blog$/i.test(href))) blogs = abs;
  });

  return {
    hero_products: Array.from(heroSet.values()).slice(0, 20),
    socials,
    contacts: {
      emails: Array.from(emails),
      phones: Array.from(phones),
      contact_page: contactPage
    },
    about: { url: aboutUrl, text: aboutText },
    important_links: {
      order_tracking: tracking,
      blogs,
      contact_us: contactPage
    }
  };
}

export async function fetchPoliciesAndFaq(origin) {
  const candidates = [
    { key: 'privacy_policy', paths: ['/policies/privacy-policy', '/pages/privacy-policy', '/privacy'] },
    { key: 'refund_policy',  paths: ['/policies/refund-policy', '/pages/refund-policy', '/refund', '/returns'] },
    { key: 'shipping_policy',paths: ['/policies/shipping-policy', '/pages/shipping-policy'] },
    { key: 'terms',          paths: ['/policies/terms-of-service', '/pages/terms-of-service', '/terms'] }
  ];

  const result = {};
  for (const c of candidates) {
    for (const p of c.paths) {
      try {
        const url = new URL(p, origin).toString();
        const html = await getText(url);
        if (!html) continue;
        const $ = loadHtml(html);
        const text = $('.rte, main, article').text().replace(/\s+/g, ' ').trim();
        if (text && text.length > 60) { result[c.key] = { url, text: text.slice(0, 6000) }; break; }
      } catch {}
    }
  }

  // FAQs
  const faqPaths = ['/pages/faq', '/faq', '/pages/faqs', '/pages/help', '/pages/support'];
  const faqs = [];
  for (const p of faqPaths) {
    try {
      const url = new URL(p, origin).toString();
      const html = await getText(url);
      const $ = loadHtml(html);

      $('details').each((_, d) => {
        const q = $(d).find('summary').text().trim();
        const a = $(d).find('*:not(summary)').text().replace(/\s+/g, ' ').trim();
        if (q && a) faqs.push({ q, a });
      });

      $('h2, h3, h4').each((_, h) => {
        const q = $(h).text().trim();
        const a = $(h).nextUntil('h2, h3, h4').text().replace(/\s+/g, ' ').trim();
        if (q && a && a.length > 10) faqs.push({ q, a });
      });

      if (faqs.length) break;
    } catch {}
  }

  return { policies: result, faqs };
}
