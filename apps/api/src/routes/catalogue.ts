import type { FastifyPluginAsync } from 'fastify';
import {
  categoriesQuerySchema,
  productListQuerySchema,
  productSlugParamsSchema,
  suggestQuerySchema,
} from '@fadenwerk/shared';
import type { CatalogueRepository } from '../catalogue/repository';

/** Catalogue data changes rarely; stock is the only fast-moving part, so cache briefly. */
const CACHE_SHORT = 'public, max-age=30, stale-while-revalidate=60';

export const catalogueRoutes: FastifyPluginAsync<{ catalogue: CatalogueRepository }> = async (app, { catalogue }) => {
  app.get('/products', async (request, reply) => {
    const query = productListQuerySchema.parse(request.query);
    reply.header('cache-control', CACHE_SHORT);
    return catalogue.listProducts(query);
  });

  app.get('/products/:slug', async (request, reply) => {
    const { slug } = productSlugParamsSchema.parse(request.params);
    const product = await catalogue.getProduct(slug);
    if (!product) {
      return reply.status(404).send({ error: 'not_found', message: `No product called "${slug}".` });
    }
    reply.header('cache-control', CACHE_SHORT);
    return product;
  });

  app.get('/categories', async (request, reply) => {
    const { department } = categoriesQuerySchema.parse(request.query);
    reply.header('cache-control', 'public, max-age=300');
    return catalogue.getCategories(department);
  });

  app.get('/credits', async (_request, reply) => {
    reply.header('cache-control', 'public, max-age=3600');
    return catalogue.getImageCredits();
  });

  app.get('/search/suggest', async (request, reply) => {
    const query = suggestQuerySchema.parse(request.query);
    reply.header('cache-control', CACHE_SHORT);
    return catalogue.suggest(query);
  });
};
