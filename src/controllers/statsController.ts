import { prisma } from '../lib/prisma.js';
import { isWin } from '../lib/stats.js';
import { LeaderboardItem, LeaderboardQuery } from '../types/stats.js';

export async function getUserStats(userId: string) {
  return prisma.userStatistics.findUniqueOrThrow({
    where: { userId },
  });
}

/**
 * Win-rate ranking. Without filters it reads the stored statistics; with a
 * faction or role it counts only the games played that way.
 */
export async function getLeaderboard(
  query: LeaderboardQuery,
): Promise<LeaderboardItem[]> {
  const { minGames = 1, faction, role } = query;

  let rows: LeaderboardItem[];

  if (!faction && !role) {
    const stats = await prisma.userStatistics.findMany({
      where: { totalGames: { gte: Math.max(minGames, 1) } },
      include: { user: { select: { nickname: true } } },
    });
    rows = stats.map((s) => ({
      userId: s.userId,
      nickname: s.user.nickname,
      winRate: s.wins / s.totalGames,
      totalGames: s.totalGames,
    }));
  } else {
    const participations = await prisma.gameParticipant.findMany({
      where: { ...(faction && { faction }), ...(role && { role }) },
      select: {
        userId: true,
        faction: true,
        user: { select: { nickname: true } },
        game: { select: { result: true } },
      },
    });

    const byUser = new Map<string, LeaderboardItem & { wins: number }>();
    for (const p of participations) {
      const row = byUser.get(p.userId) ?? {
        userId: p.userId,
        nickname: p.user.nickname,
        winRate: 0,
        totalGames: 0,
        wins: 0,
      };
      row.totalGames += 1;
      if (isWin(p.faction, p.game.result)) row.wins += 1;
      byUser.set(p.userId, row);
    }

    rows = [...byUser.values()]
      .filter((r) => r.totalGames >= Math.max(minGames, 1))
      .map(({ wins, ...r }) => ({ ...r, winRate: wins / r.totalGames }));
  }

  // Higher win rate first; more games breaks ties
  return rows.sort(
    (a, b) => b.winRate - a.winRate || b.totalGames - a.totalGames,
  );
}
