import { normalizeOrigin } from '../utils/url.js';
import {
  isLikelyShopify,
  fetchAllProducts,
  fetchHomePageInsights,
  fetchPoliciesAndFaq
} from '../extractors/shopify.js';

export async function fetchBrandInsights(websiteUrl) {
  const origin = normalizeOrigin(websiteUrl);

  // Verify Shopify (heuristic)
  const ok = await isLikelyShopify(origin);
  if (!ok) return null; // triggers 401

  // Parallelize
  const [products, home, policiesFaq] = await Promise.all([
    fetchAllProducts(origin),
    fetchHomePageInsights(origin),
    fetchPoliciesAndFaq(origin)
  ]);

  const brand = {
    domain: origin.host,
    name: null,
    about: home.about?.text || null,
    contacts: home.contacts,
    socials: home.socials,
    important_links: home.important_links
  };

  return {
    brand,
    products,
    hero_products: home.hero_products,
    policies: policiesFaq.policies,
    faqs: policiesFaq.faqs
  };
}
