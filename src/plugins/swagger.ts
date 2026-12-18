import { jsonSchemaTransform } from 'fastify-type-provider-zod';
import { FastifyDynamicSwaggerOptions } from '@fastify/swagger';
import { readFileSync } from 'node:fs';

// Works from both src/ (dev) and dist/ (build): package.json is two levels up
const pkg = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as { version: string };

export const swaggerOptions: FastifyDynamicSwaggerOptions = {
  transform: jsonSchemaTransform,
  openapi: {
    info: {
      title: 'Avalog API',
      version: pkg.version,
    },
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [
      {
        BearerAuth: [],
      },
    ],
  },
};

export const swaggerUiOptions = {
  routePrefix: '/docs',
  uiConfig: {
    deepLinking: true,
  },
};
