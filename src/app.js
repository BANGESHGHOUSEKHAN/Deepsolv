import Fastify from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUI from '@fastify/swagger-ui';
import insightsRoute from './routes/insights.route.js';

export async function buildApp() {
  const app = Fastify({ logger: true });

  await app.register(swagger, {
    openapi: {
      info: { title: 'Shopify Insights API', version: '1.0.0' }
    }
  });
  await app.register(swaggerUI, { routePrefix: '/docs' });

  await app.register(insightsRoute, { prefix: '/' });

  app.setErrorHandler((err, req, reply) => {
    req.log.error(err);
    if (err.validation) {
      return reply.status(422).send({ error: 'invalid_input' });
    }
    return reply.status(500).send({ error: 'internal_error' });
  });

  return app;
}
