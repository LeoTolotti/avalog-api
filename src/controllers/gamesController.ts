import { prisma } from '../lib/prisma.js';
import { recalculateStats } from '../lib/recalculateStats.js';
import { CreateGameInput } from '../types/games.js';

export async function getGames() {
  const games = await prisma.game.findMany({
    select: {
      id: true,
      groupId: true,
      result: true,
      winType: true,
      notes: true,
      playedAt: true,
    },
  });

  return games.map((game) => ({
    ...game,
    playedAt: game.playedAt.toISOString(),
  }));
}

export async function createGame(data: CreateGameInput) {
  return prisma.$transaction(async (tx) => {
    const game = await tx.game.create({
      data: {
        groupId: data.groupId,
        result: data.result,
        winType: data.winType,
        notes: data.notes,
        participants: {
          create: data.participants.map((p) => ({
            userId: p.userId,
            role: p.role,
            faction: p.faction,
          })),
        },
      },
      include: { participants: true },
    });

    await recalculateStats(
      tx,
      game.participants.map((p) => p.userId),
    );
    return game;
  });
}

export async function getGameById(gameId: string) {
  const game = await prisma.game.findUniqueOrThrow({
    where: { id: gameId },
    include: {
      participants: true,
    },
  });
  return { ...game, playedAt: game.playedAt.toISOString() };
}

export async function updateGame(
  gameId: string,
  data: Partial<CreateGameInput>,
) {
  const { participants, ...gameData } = data;

  return prisma.$transaction(async (tx) => {
    const before = await tx.gameParticipant.findMany({
      where: { gameId },
      select: { userId: true },
    });

    const updatedGame = await tx.game.update({
      where: { id: gameId },
      data: gameData,
    });

    if (participants) {
      await tx.gameParticipant.deleteMany({ where: { gameId } });
      await tx.gameParticipant.createMany({
        data: participants.map((p) => ({
          gameId,
          userId: p.userId,
          role: p.role,
          faction: p.faction,
        })),
      });
    }

    // Players removed from the game and players added both need new stats
    await recalculateStats(tx, [
      ...before.map((p) => p.userId),
      ...(participants ?? []).map((p) => p.userId),
    ]);

    return updatedGame;
  });
}

export async function deleteGame(gameId: string) {
  return prisma.$transaction(async (tx) => {
    const participants = await tx.gameParticipant.findMany({
      where: { gameId },
      select: { userId: true },
    });

    await tx.gameParticipant.deleteMany({ where: { gameId } });
    await tx.game.delete({ where: { id: gameId } });
    await recalculateStats(
      tx,
      participants.map((p) => p.userId),
    );
  });
}
