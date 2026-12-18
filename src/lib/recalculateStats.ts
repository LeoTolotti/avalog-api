import type { Prisma } from '../generated/prisma/client.js';
import { computeStats } from './stats.js';

type Tx = Prisma.TransactionClient;

/**
 * Recomputes the stored statistics of the given players from their games.
 * Recomputing from scratch (instead of incrementing) keeps the numbers
 * right after games are edited or deleted.
 */
export async function recalculateStats(tx: Tx, userIds: Iterable<string>) {
  for (const userId of new Set(userIds)) {
    const participations = await tx.gameParticipant.findMany({
      where: { userId },
      select: { role: true, faction: true, game: { select: { result: true } } },
    });

    const stats = computeStats(
      participations.map((p) => ({
        role: p.role,
        faction: p.faction,
        result: p.game.result,
      })),
    );

    await tx.userStatistics.upsert({
      where: { userId },
      create: { userId, ...stats },
      update: stats,
    });
  }
}
