import { fastify } from 'fastify';
import { fastifyCors } from '@fastify/cors';
import {
  validatorCompiler,
  serializerCompiler,
  ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { fastifySwagger } from '@fastify/swagger';
import { fastifySwaggerUi } from '@fastify/swagger-ui';
import fastifyJwt from '@fastify/jwt';
import { routes } from './routes/routes.js';
import { swaggerOptions, swaggerUiOptions } from './plugins/swagger.js';
import { errorHandler } from './plugins/errorHandler.js';

export function buildApp({ jwtSecret }: { jwtSecret: string }) {
  const app = fastify({
    logger: process.env.NODE_ENV !== 'test',
  }).withTypeProvider<ZodTypeProvider>();

  app.register(fastifyJwt.default, { secret: jwtSecret });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(errorHandler);

  app.register(fastifyCors, { origin: process.env.CORS_ORIGIN ?? '*' });

  app.register(fastifySwagger, swaggerOptions);
  app.register(fastifySwaggerUi, swaggerUiOptions);

  app.get('/health', { schema: { hide: true } }, async () => ({
    status: 'ok',
  }));

  app.register(routes);

  return app;
}
