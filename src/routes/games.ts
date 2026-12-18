import { FastifyTypedInstance } from '../types/fastify.js';
import { authenticate } from '../plugins/authenticate.js';
import { schemaGames } from '../schemas/games.js';
import {
  createGame,
  deleteGame,
  getGameById,
  getGames,
  updateGame,
} from '../controllers/gamesController.js';
import {
  assertGameAdmin,
  assertGroupMember,
  assertParticipantsInGroup,
} from '../lib/permissions.js';

export async function gamesRoutes(app: FastifyTypedInstance) {
  app.get(
    '/',
    {
      preHandler: [authenticate],
      schema: schemaGames.getAll,
    },
    async () => getGames(),
  );

  app.post(
    '/',
    {
      preHandler: [authenticate],
      schema: schemaGames.create,
    },
    async (request, reply) => {
      await assertGroupMember(request.body.groupId, request.user.id);
      await assertParticipantsInGroup(
        request.body.groupId,
        request.body.participants.map((p) => p.userId),
      );
      const game = await createGame(request.body);
      return reply.status(201).send({ id: game.id });
    },
  );

  app.get(
    '/:id',
    {
      preHandler: [authenticate],
      schema: schemaGames.getById,
    },
    async (request) => getGameById(request.params.id),
  );

  app.put(
    '/:id',
    {
      preHandler: [authenticate],
      schema: schemaGames.updateById,
    },
    async (request, reply) => {
      const groupId = await assertGameAdmin(request.params.id, request.user.id);
      if (request.body.participants) {
        await assertParticipantsInGroup(
          groupId,
          request.body.participants.map((p) => p.userId),
        );
      }
      await updateGame(request.params.id, request.body);
      return reply.status(204).send();
    },
  );

  app.delete(
    '/:id',
    {
      preHandler: [authenticate],
      schema: schemaGames.deleteById,
    },
    async (request, reply) => {
      await assertGameAdmin(request.params.id, request.user.id);
      await deleteGame(request.params.id);
      return reply.status(204).send();
    },
  );
}
