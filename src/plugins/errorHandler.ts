import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { Prisma } from '../generated/prisma/client.js';
import { HttpError } from '../lib/errors.js';

const prismaErrors: Record<string, { status: number; message: string }> = {
  P2025: { status: 404, message: 'Resource not found' },
  P2002: { status: 409, message: 'Resource already exists' },
  P2003: { status: 409, message: 'Resource is still referenced by other data' },
};

export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (hasZodFastifySchemaValidationErrors(error)) {
    return reply.status(400).send({
      error: 'Validation error',
      details: error.validation.map((issue) => ({
        path: issue.instancePath,
        message: issue.message,
      })),
    });
  }

  if (error instanceof HttpError) {
    return reply.status(error.statusCode).send({ error: error.message });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const mapped = prismaErrors[error.code];
    if (mapped) {
      return reply.status(mapped.status).send({ error: mapped.message });
    }
  }

  if (error.statusCode && error.statusCode < 500) {
    return reply.status(error.statusCode).send({ error: error.message });
  }

  request.log.error(error);
  return reply.status(500).send({ error: 'Internal server error' });
}
