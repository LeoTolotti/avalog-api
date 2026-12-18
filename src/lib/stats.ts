import type { Faction, GameResult, Role } from '../generated/prisma/enums.js';

export type Participation = {
  role: Role;
  faction: Faction;
  result: GameResult;
};

export type ComputedStats = {
  totalGames: number;
  wins: number;
  goodWins: number;
  evilWins: number;
  mostPlayedRole: Role | null;
  bestRole: Role | null;
};

export function isWin(faction: Faction, result: GameResult) {
  return (
    (faction === 'GOOD' && result === 'GOOD_WIN') ||
    (faction === 'EVIL' && result === 'EVIL_WIN')
  );
}

/**
 * Statistics for one player from all of their game participations.
 * - mostPlayedRole: most games; ties go to the role with more wins
 * - bestRole: highest win rate; ties go to the role played more often
 */
export function computeStats(participations: Participation[]): ComputedStats {
  const byRole = new Map<Role, { games: number; wins: number }>();
  let wins = 0;
  let goodWins = 0;
  let evilWins = 0;

  for (const { role, faction, result } of participations) {
    const won = isWin(faction, result);
    if (won) {
      wins += 1;
      if (faction === 'GOOD') goodWins += 1;
      else evilWins += 1;
    }
    const current = byRole.get(role) ?? { games: 0, wins: 0 };
    byRole.set(role, {
      games: current.games + 1,
      wins: current.wins + (won ? 1 : 0),
    });
  }

  const roles = [...byRole.entries()];
  const pick = (
    better: (
      a: { games: number; wins: number },
      b: { games: number; wins: number },
    ) => number,
  ) =>
    roles.length === 0
      ? null
      : roles.reduce((best, entry) =>
          better(entry[1], best[1]) > 0 ? entry : best,
        )[0];

  return {
    totalGames: participations.length,
    wins,
    goodWins,
    evilWins,
    mostPlayedRole: pick((a, b) => a.games - b.games || a.wins - b.wins),
    bestRole: pick(
      (a, b) => a.wins / a.games - b.wins / b.games || a.games - b.games,
    ),
  };
}
