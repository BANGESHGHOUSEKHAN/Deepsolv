import { z } from 'zod';
import { fetchBrandInsights } from '../services/insights.service.js';
import { prismaHere } from '../prisma/prisma/index.js';

const bodySchema = z.object({
  website_url: z.string().url()
});

export default async function (app) {
  app.post('/insights', async (req, reply) => {
    console.log('Received request for insights:', req.body);
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) return reply.status(422).send({ error: 'invalid_input' });

    try {
        console.log('Received request for insights:', parsed.data.website_url);
        const savedData = await prismaHere.brand.create({
          data: {
            domain: parsed.data.website_url
          }
        });
        console.log('Saved brand data:', savedData);
      const data = await fetchBrandInsights(parsed.data.website_url);
      if (!data) return reply.status(401).send({ error: 'website_not_found_or_not_shopify' });
      return reply.send(data);
    } catch (e) {
      req.log.error(e);
      return reply.status(500).send({ error: 'internal_error' });
    }
  });

  // (Bonus placeholder) If you persist to MySQL, add GET /insights/:domain to read from DB
  app.get('/insights/:domain', async (_req, reply) => {
    return reply.status(501).send({ error: 'not_implemented' });
  });
}
